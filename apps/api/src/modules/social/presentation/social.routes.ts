import crypto from 'crypto';
import { logger } from '../../observability';
import { holderPosition } from '../application/holder-position';
import { verifyMessage, type Address, type Hex } from 'viem';
import {
  type TokenCommentEntity,
  getUserIdentity,
  isAddress,
  buildCommentSignMessage,
  buildSessionSignMessage,
  buildLegacySessionSignMessage,
  buildEraseDataSignMessage,
  legacySignaturesAccepted,
  sanitizeCreatorProfile,
  type CreatorProfile,
  checkHandle,
  normalizeHandle,
  HANDLE_CHANGE_COOLDOWN_MS,
  HANDLE_RELEASE_HOLD_MS,
  ok,
  err,
} from '@goton/shared-types';
import {
  safeStringify,
  parseJsonBody,
  PayloadTooLargeError,
  createSessionToken,
  requireSocialSession,
  sessionAddressFromRequest,
  canonicalSignatureKey,
  checkSiweMessage,
  isAllowedSiteOrigin,
} from '../../../core';
import type { RouteContext, Router } from '../../../core/http/router';
import type { AppContainer } from '../../../app/container';

/** HTTP routes of the social module, registered in the order they are matched. */
export function registerSocialRoutes(router: Router, deps: AppContainer): void {
  const { repository, chainRegistry, cache, memoryCache } = deps;
  // GET /api/users/resolve?query=:query
  router.on('GET', '/api/users/resolve', async ({ url, replyJson, replyError }) => {
    const q = url.searchParams.get('query') || '';
    if (!q) {
      return replyError('INVALID_PARAM', 'query is required', 400);
    }
    const resolvedAddress = repository.findAddressByIdentity
      ? await repository.findAddressByIdentity(q)
      : null;
    if (!resolvedAddress) {
      return replyJson(err('USER_NOT_FOUND', 'User identity could not be resolved'), 404);
    }
    const identity = getUserIdentity(resolvedAddress);
    const handle = (await repository.getHandle?.(resolvedAddress)) ?? null;
    return replyJson(ok({ address: resolvedAddress, identity, handle }), 200);
  });

  router.use(async ({ req, url, replyJson, replyError }) => {
    const followMatch = url.pathname.match(
      /^\/api\/users\/([a-zA-Z0-9_#.-]+)\/(follows|followers|following|follow)$/,
    );
    if (followMatch) {
      const [, identifier, action] = followMatch;
      let address = identifier;
      if (!isAddress(address)) {
        const resolved = repository.findAddressByIdentity
          ? await repository.findAddressByIdentity(address)
          : null;
        if (!resolved) {
          return replyJson(err('USER_NOT_FOUND', 'User identity could not be resolved'), 404);
        }
        address = resolved;
      }
      if (!repository.getFollowStats || !repository.toggleFollow || !repository.listFollows) {
        return replyError('NOT_SUPPORTED', 'Follows are not available', 501);
      }

      if (action === 'follow' && req.method === 'POST') {
        try {
          // `follow` states the intent (true follows, false unfollows), so a client whose view
          // is stale or that sends twice cannot flip the follow back. Without it: toggle (old clients).
          const body = await parseJsonBody<{ userAddress?: string; follow?: unknown }>(req, 2048);
          const want = typeof body.follow === 'boolean' ? body.follow : undefined;
          const userAddress = String(body.userAddress || '').trim();
          if (!isAddress(userAddress)) {
            return replyError('INVALID_ADDRESS', 'Valid Ethereum address required to follow', 400);
          }
          if (userAddress.toLowerCase() === address.toLowerCase()) {
            return replyError('INVALID_FOLLOW', 'You cannot follow yourself', 400);
          }
          const sessionError = requireSocialSession(req, userAddress, 'follow');
          if (sessionError) {
            return replyError(sessionError.code, sessionError.message, sessionError.status);
          }
          return replyJson(ok(await repository.toggleFollow(userAddress, address, want)), 200);
        } catch (e) {
          if (e instanceof PayloadTooLargeError) {
            return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
          }
          return replyError('FOLLOW_ERROR', 'Failed to process follow', 400);
        }
      }

      if (req.method === 'GET' && action === 'follows') {
        const viewer = url.searchParams.get('viewer') ?? undefined;
        const validViewer = viewer && isAddress(viewer) ? viewer : undefined;
        return replyJson(ok(await repository.getFollowStats(address, validViewer)), 200);
      }

      if (req.method === 'GET' && (action === 'followers' || action === 'following')) {
        const limit = Math.min(Math.max(1, Number(url.searchParams.get('limit')) || 100), 500);
        const rows = await repository.listFollows(address, action, limit);
        const handles = (await repository.getHandles?.(rows.map((r) => r.address))) ?? {};
        return replyJson(
          ok(
            rows.map((r) => ({
              ...r,
              identity: getUserIdentity(r.address),
              handle: handles[r.address.toLowerCase()] ?? null,
            })),
          ),
          200,
        );
      }

      return replyError('METHOD_NOT_ALLOWED', 'Method not allowed', 405);
    }
  });

  router.on(
    'GET',
    /^\/api\/users\/([a-zA-Z0-9_#.-]+)\/portfolio$/,
    async ({ replyJson }, userPortfolioMatch) => {
      const identifier = userPortfolioMatch[1];
      let address = identifier;
      if (!isAddress(address)) {
        const resolved = repository.findAddressByIdentity
          ? await repository.findAddressByIdentity(address)
          : null;
        if (!resolved) {
          return replyJson(err('USER_NOT_FOUND', 'User identity could not be resolved'), 404);
        }
        address = resolved;
      }

      const positions = repository.getUserPositions
        ? await repository.getUserPositions(address)
        : [];
      return replyJson(ok(positions), 200);
    },
  );

  router.on('GET', /^\/api\/users\/([a-zA-Z0-9_#.-]+)$/, async ({ replyJson }, userMatch) => {
    const identifier = userMatch[1];
    let address = identifier;
    if (!isAddress(address)) {
      const resolved = repository.findAddressByIdentity
        ? await repository.findAddressByIdentity(address)
        : null;
      if (!resolved) {
        return replyJson(err('USER_NOT_FOUND', 'User identity could not be resolved'), 404);
      }
      address = resolved;
    }

    const identity = getUserIdentity(address);
    const handle = (await repository.getHandle?.(address)) ?? null;
    return replyJson(ok({ address, identity, handle }), 200);
  });

  // GET /api/feed or /api/callouts — global community callouts across all tokens
  router.use(async ({ req, url, replyJson }) => {
    if (
      (url.pathname === '/api/feed' || url.pathname === '/api/callouts') &&
      req.method === 'GET'
    ) {
      const rawLimit = parseInt(url.searchParams.get('limit') ?? '50', 10);
      const rawOffset = parseInt(url.searchParams.get('offset') ?? '0', 10);
      const limit = Math.min(100, Math.max(1, isNaN(rawLimit) ? 50 : rawLimit));
      const offset = Math.max(0, isNaN(rawOffset) ? 0 : rawOffset);
      const viewer = url.searchParams.get('viewer') || undefined;
      const author = url.searchParams.get('author') || undefined;
      const callouts = (await repository.getFeedCallouts?.(limit, offset, viewer, author)) || [];
      return replyJson(ok(callouts));
    }
  });

  router.on(
    'GET',
    /^\/api\/tokens\/(0x[a-fA-F0-9]{40})\/comments$/,
    async ({ url, replyJson }, commentsMatch) => {
      const address = commentsMatch[1];
      const viewer = url.searchParams.get('viewer') || undefined;
      const comments = (await repository.getComments?.(address, viewer)) || [];
      return replyJson(ok(comments));
    },
  );

  router.on(
    'POST',
    /^\/api\/tokens\/(0x[a-fA-F0-9]{40})\/comments$/,
    async ({ req, replyJson, replyError }, commentsMatch) => {
      const address = commentsMatch[1];
      try {
        const body = await parseJsonBody<{
          content?: string;
          authorAddress?: string;
          imageUrl?: string;
          targetMcap?: string;
          positionUsd?: number;
          callType?: 'call' | 'comment';
          parentId?: string;
          quotedCalloutId?: string;
          signature?: Hex;
          timestamp?: number;
        }>(req, 32_768);
        const content = String(body.content || '').trim();
        const authorAddress = String(body.authorAddress || '').trim();
        const signature = body.signature;
        const timestamp = body.timestamp;
        const imageUrl = body.imageUrl ? String(body.imageUrl).trim() : undefined;
        const targetMcap = body.targetMcap ? String(body.targetMcap).trim() : undefined;
        const parentId = body.parentId ? String(body.parentId).trim() : undefined;
        const quotedCalloutId = body.quotedCalloutId
          ? String(body.quotedCalloutId).trim()
          : undefined;
        // Client-supplied position sizes are never displayed: only a size verified below (callouts)
        // is stored. Tests may still pass one to stand in for a holder.
        const claimedPositionUsd =
          typeof body.positionUsd === 'number' && Number.isFinite(body.positionUsd)
            ? body.positionUsd
            : undefined;
        let positionUsd: number | undefined;
        let supplyPercent: number | undefined;
        const callType = body.callType === 'comment' ? 'comment' : 'call';
        if (!content || content.length > 500) {
          return replyError(
            'INVALID_COMMENT',
            'Comment content must be between 1 and 500 characters',
            400,
          );
        }
        if (!isAddress(authorAddress)) {
          return replyError(
            'INVALID_AUTHOR',
            'Valid Ethereum wallet address is required to comment',
            400,
          );
        }

        // Cryptographic authentication: verify wallet signature to defeat author impersonation
        if (signature) {
          if (!timestamp || typeof timestamp !== 'number' || isNaN(timestamp)) {
            return replyError(
              'INVALID_TIMESTAMP',
              'Valid millisecond timestamp is required with signature',
              400,
            );
          }
          const ageMs = Math.abs(Date.now() - timestamp);
          if (ageMs > 10 * 60 * 1000) {
            return replyError(
              'EXPIRED_SIGNATURE',
              'Signature timestamp has expired (validity window is 10 minutes)',
              401,
            );
          }

          const signMessage = buildCommentSignMessage({
            tokenAddress: address,
            authorAddress,
            content,
            timestamp,
            imageUrl,
            targetMcap,
            parentId,
            quotedCalloutId,
            callType,
          });

          let isValid = false;
          try {
            isValid = await verifyMessage({
              address: authorAddress as Address,
              message: signMessage,
              signature,
            });
            // Transition: clients built before every field was signed sign only the base lines.
            if (!isValid && legacySignaturesAccepted()) {
              isValid = await verifyMessage({
                address: authorAddress as Address,
                message: buildCommentSignMessage({
                  tokenAddress: address,
                  authorAddress,
                  content,
                  timestamp,
                }),
                signature,
              });
            }
          } catch (e) {
            if (e instanceof PayloadTooLargeError) {
              return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
            }
            isValid = false;
          }

          if (!isValid) {
            return replyError(
              'INVALID_SIGNATURE',
              'Cryptographic signature does not match author wallet address',
              401,
            );
          }
          // One post per signature: a captured payload cannot be replayed in its 10-minute window.
          // Keyed by the signature's canonical form: its other encodings verify too (v 0/1, high s).
          const replayKey = `sig:comment:${canonicalSignatureKey(signature) ?? signature.toLowerCase()}`;
          const uses = await cache
            .increment(replayKey, 11 * 60 * 1000)
            .catch(() => memoryCache.increment(replayKey, 11 * 60 * 1000));
          if (uses > 1) {
            return replyError('SIGNATURE_REUSED', 'This signature was already used to post', 409);
          }
        } else if (process.env.NODE_ENV !== 'test') {
          return replyError(
            'SIGNATURE_REQUIRED',
            'Cryptographic wallet signature is required to post comments and callouts',
            401,
          );
        }

        // Validate imageUrl — only allow https:// or ipfs:// to block javascript: injection.
        if (imageUrl) {
          if (imageUrl.length > 2048 || !/^(https:\/\/|ipfs:\/\/)/.test(imageUrl)) {
            return replyError(
              'INVALID_IMAGE_URL',
              'imageUrl must be an https:// or ipfs:// URL (max 2048 chars)',
              400,
            );
          }
        }

        // Callout position check: callers must hold a position in the token to post a callout
        if (callType === 'call') {
          let hasPosition = false;
          let verifiedPositionUsd = 0;

          // H-03 fix: client-supplied positionUsd is not trusted as ownership proof.
          // 1. Check indexed holders from repository (fast local DB lookup)
          try {
            const holders = await repository.getHolders(address);
            const inHolders = holders.find(
              (h) => h.address.toLowerCase() === authorAddress.toLowerCase(),
            );
            if (inHolders) {
              const [token, mkt] = await Promise.all([
                repository.findByAddress(address as `0x${string}`),
                repository.getMarketData(address as `0x${string}`),
              ]);
              // Indexed balances are raw units: scale by the token's decimals before pricing.
              const position = holderPosition(inHolders, token?.decimals ?? 18, mkt?.priceUsd ?? 0);
              if (position) {
                hasPosition = true;
                verifiedPositionUsd = position.usd;
                supplyPercent = position.supplyPercent;
              }
            }
          } catch {
            // Non-blocking
          }

          // 3. Fallback: on-chain verification with strict 1s timeout to avoid RPC latency
          if (!hasPosition) {
            try {
              const token = await repository.findByAddress(address as `0x${string}`);
              const chain = token
                ? chainRegistry.resolveForToken(token)
                : chainRegistry.getChainByParam(undefined);

              const rpcTimeout = new Promise<bigint>((_, reject) =>
                setTimeout(() => reject(new Error('RPC_TIMEOUT')), 1000),
              );

              const balPromise = chain.client.readContract({
                address: address as `0x${string}`,
                abi: [
                  {
                    name: 'balanceOf',
                    type: 'function',
                    stateMutability: 'view',
                    inputs: [{ name: 'account', type: 'address' }],
                    outputs: [{ name: '', type: 'uint256' }],
                  },
                ],
                functionName: 'balanceOf',
                args: [authorAddress as `0x${string}`],
              }) as Promise<bigint>;

              const balWei = await Promise.race([balPromise, rpcTimeout]);

              if (balWei > 0n) {
                hasPosition = true;
                const decimals = token?.decimals ?? 18;
                const tokenCount = Number(balWei) / 10 ** decimals;
                const mkt = await repository.getMarketData(address as `0x${string}`);
                const price = mkt?.priceUsd ?? 0;
                verifiedPositionUsd = tokenCount * price;

                if (token?.totalSupply) {
                  try {
                    const totalTokens = Number(BigInt(token.totalSupply)) / 10 ** decimals;
                    if (totalTokens > 0) {
                      supplyPercent = Math.min(100, Math.max(0, (tokenCount / totalTokens) * 100));
                    }
                  } catch {
                    /* ignore invalid totalSupply string */
                  }
                }
              }
            } catch {
              // Non-blocking
            }
          }
          if (
            !hasPosition &&
            process.env.NODE_ENV === 'test' &&
            claimedPositionUsd &&
            claimedPositionUsd > 0
          ) {
            hasPosition = true;
            verifiedPositionUsd = claimedPositionUsd;
          }

          if (!hasPosition) {
            return replyError(
              'NO_TOKEN_POSITION',
              'You must hold a position in this token to post a callout. Please buy tokens first.',
              400,
            );
          }

          if (verifiedPositionUsd > 0) {
            positionUsd = verifiedPositionUsd;
          }
        }

        // Snapshot current market price for PnL calculation on feed read
        let priceAtPost: number | undefined;
        try {
          const mkt = await repository.getMarketData(address as `0x${string}`);
          if (mkt?.priceUsd && mkt.priceUsd > 0) {
            priceAtPost = mkt.priceUsd;
          }
        } catch {
          // Non-blocking — PnL display degrades gracefully without entry price
        }

        const comment: TokenCommentEntity = {
          id: crypto.randomUUID(),
          tokenAddress: address,
          authorAddress,
          content,
          imageUrl,
          likesCount: 0,
          createdAt: Date.now(),
          targetMcap,
          positionUsd,
          supplyPercent,
          priceAtPost,
          callType,
          parentId,
          quotedCalloutId,
          repostsCount: 0,
          quotesCount: 0,
          repliesCount: 0,
        };

        await repository.saveComment?.(comment);
        return replyJson(ok(comment), 201);
      } catch (e) {
        if (e instanceof PayloadTooLargeError) {
          return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
        }
        return replyError('COMMENT_ERROR', 'Failed to save comment', 400);
      }
    },
  );

  router.on(
    'GET',
    /^\/api\/profiles\/(0x[a-fA-F0-9]{40})$/,
    async ({ replyEnvelope }, profileMatch) => {
      const [profile, handle] = await Promise.all([
        repository.getProfile?.(profileMatch[1]),
        repository.getHandle?.(profileMatch[1]),
      ]);
      return replyEnvelope(
        ok({
          address: profileMatch[1].toLowerCase(),
          profile: profile ?? null,
          handle: handle ?? null,
        }),
      );
    },
  );

  router.on(
    'PUT',
    /^\/api\/profiles\/(0x[a-fA-F0-9]{40})$/,
    async ({ req, replyError, replyEnvelope }, profileMatch) => {
      const address = profileMatch[1];
      const sessionError = requireSocialSession(req, address, 'edit this profile');
      if (sessionError)
        return replyError(sessionError.code, sessionError.message, sessionError.status);
      try {
        const body = await parseJsonBody<Partial<CreatorProfile>>(req, 8192);
        const profile = sanitizeCreatorProfile(body);
        if (typeof profile === 'string') return replyError('INVALID_PROFILE', profile, 400);
        await repository.saveProfile?.(address, profile);
        return replyEnvelope(ok({ address: address.toLowerCase(), profile }));
      } catch (e) {
        if (e instanceof PayloadTooLargeError) {
          return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
        }
        return replyError('PROFILE_ERROR', 'Failed to save profile', 400);
      }
    },
  );

  // GET /api/handles?addresses=0x..,0x.. — custom usernames of up to 100 wallets at once.
  router.on('GET', '/api/handles', async ({ url, replyError, replyEnvelope }) => {
    const addresses = (url.searchParams.get('addresses') ?? '')
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    if (addresses.length === 0 || addresses.length > 100 || !addresses.every(isAddress)) {
      return replyError(
        'INVALID_PARAM',
        'addresses must be 1 to 100 comma-separated addresses',
        400,
      );
    }
    const handles = (await repository.getHandles?.(addresses)) ?? {};
    return replyEnvelope(ok(handles));
  });

  // GET /api/handles/:handle — whether a custom username is free for `viewer` to take.
  router.on(
    'GET',
    /^\/api\/handles\/(@?[a-zA-Z0-9_.-]{1,40})$/,
    async ({ url, replyEnvelope }, handleMatch) => {
      const viewer = url.searchParams.get('viewer') || undefined;
      const check = checkHandleFor(handleMatch[1], viewer);
      if (!check.ok) {
        return replyEnvelope(
          ok({
            handle: normalizeHandle(handleMatch[1]),
            available: false,
            reason: check.reason,
            message: check.message,
          }),
        );
      }
      // Held for its previous owner counts as taken for everyone else.
      const owner =
        (await repository.findAddressByHandle?.(check.handle)) ??
        (await repository.findHandleHolder?.(check.handle, HANDLE_RELEASE_HOLD_MS)) ??
        null;
      const mine = Boolean(owner && viewer && owner.toLowerCase() === viewer.toLowerCase());
      return replyEnvelope(
        ok({
          handle: check.handle,
          available: !owner || mine,
          reason: owner && !mine ? 'taken' : null,
          message: owner && !mine ? 'This username is taken.' : null,
        }),
      );
    },
  );

  // PUT /api/profiles/:address/handle — sets or removes the wallet's custom username.
  router.on(
    'PUT',
    /^\/api\/profiles\/(0x[a-fA-F0-9]{40})\/handle$/,
    async ({ req, replyError, replyEnvelope }, handleMatch) => {
      const address = handleMatch[1];
      const sessionError = requireSocialSession(req, address, 'change this username', true);
      if (sessionError)
        return replyError(sessionError.code, sessionError.message, sessionError.status);
      if (!repository.setHandle) return replyError('NOT_SUPPORTED', 'Usernames unavailable', 501);
      let body: { handle?: string | null } = {};
      try {
        body = await parseJsonBody<typeof body>(req, 1024);
      } catch (e) {
        if (e instanceof PayloadTooLargeError) {
          return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
        }
        return replyError('INVALID_HANDLE', 'Invalid request body', 400);
      }
      let next: string | null = null;
      if (body.handle !== null && body.handle !== undefined && String(body.handle).trim() !== '') {
        const check = checkHandleFor(String(body.handle), address);
        if (!check.ok) return replyError('INVALID_HANDLE', check.message, 400);
        next = check.handle;
      }
      const result = await repository.setHandle(
        address,
        next,
        HANDLE_CHANGE_COOLDOWN_MS,
        HANDLE_RELEASE_HOLD_MS,
      );
      if (result.status === 'taken' || result.status === 'held') {
        return replyError('HANDLE_TAKEN', 'This username is taken.', 409);
      }
      if (result.status === 'cooldown') {
        return replyError(
          'HANDLE_COOLDOWN',
          `You can change your username again on ${new Date(result.retryAt).toISOString().slice(0, 10)}.`,
          429,
          { 'Retry-After': String(Math.max(1, Math.ceil((result.retryAt - Date.now()) / 1000))) },
        );
      }
      logger.info('[Profile] username changed', {
        address: address.toLowerCase(),
        handle: result.handle,
      });
      return replyEnvelope(ok({ address: address.toLowerCase(), handle: result.handle }));
    },
  );

  router.on(
    'DELETE',
    /^\/api\/users\/(0x[a-fA-F0-9]{40})\/data$/,
    async ({ req, replyError, replyEnvelope }, eraseMatch) => {
      const address = eraseMatch[1];
      let body: { issuedAt?: number; signature?: Hex } = {};
      try {
        body = await parseJsonBody<typeof body>(req, 2048);
      } catch (e) {
        if (e instanceof PayloadTooLargeError) {
          return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
        }
      }
      const authError = await authorizeErasure(req, address, body);
      if (authError) return replyError(authError.code, authError.message, authError.status);
      if (!repository.deleteUserData)
        return replyError('NOT_SUPPORTED', 'Erasure unavailable', 501);
      const deleted = {
        ...(await repository.deleteUserData(address)),
        // Chat messages, discussion topics and replies the wallet wrote.
        community: deps.communityService.eraseAuthor(address),
      };
      logger.info('[Privacy] user data erased', { address: address.toLowerCase(), ...deleted });
      return replyEnvelope(ok({ address: address.toLowerCase(), deleted }));
    },
  );

  // GET /api/auth/nonce: a single-use nonce for the next EIP-4361 sign-in message (GT-03)
  router.on('GET', '/api/auth/nonce', async ({ replyEnvelope }) =>
    replyEnvelope(ok({ nonce: await deps.siweNonces.issue() })),
  );

  // POST /api/auth/session: exchange one signed EIP-4361 message for a 24h social session token
  // (API-09, GT-03). The message must name one of our sites and carry an unused server nonce.
  router.on('POST', '/api/auth/session', async ({ req, replyError, replyEnvelope }) => {
    try {
      const body = await parseJsonBody<{
        message?: string;
        address?: string;
        issuedAt?: number;
        signature?: Hex;
      }>(req, 4096);
      if (!body.signature) {
        return replyError('INVALID_SESSION_REQUEST', 'message and signature are required', 400);
      }
      const signature = body.signature;

      if (typeof body.message === 'string' && body.message) {
        const check = checkSiweMessage(body.message, isAllowedSiteOrigin);
        if (!check.ok) return replyError('INVALID_SIGN_IN', check.message, 401);
        const signed = await verifyMessage({
          address: check.address,
          message: body.message,
          signature,
        }).catch(() => false);
        if (!signed) {
          return replyError(
            'INVALID_SIGNATURE',
            'Signature does not match the wallet address',
            401,
          );
        }
        // Consumed only after the signature checks out, so nobody can burn another wallet's nonce.
        if (!(await deps.siweNonces.consume(check.nonce))) {
          return replyError(
            'INVALID_NONCE',
            'Sign-in nonce is unknown, expired or already used',
            401,
          );
        }
        return replyEnvelope(ok(createSessionToken(check.address)));
      }

      // Pre-GT-03 clients (no domain or nonce in the message): only until the legacy cutoff.
      if (!legacySignaturesAccepted()) {
        return replyError('INVALID_SESSION_REQUEST', 'message and signature are required', 400);
      }
      const address = String(body.address || '').trim();
      const issuedAt = Number(body.issuedAt);
      if (!isAddress(address) || !Number.isFinite(issuedAt)) {
        return replyError(
          'INVALID_SESSION_REQUEST',
          'address, issuedAt and signature are required',
          400,
        );
      }
      if (Math.abs(Date.now() - issuedAt) > 10 * 60 * 1000) {
        return replyError('EXPIRED_SIGNATURE', 'Sign-in message is older than 10 minutes', 401);
      }
      const signedBy = (message: string) =>
        verifyMessage({ address: address as Address, message, signature }).catch(() => false);
      const valid =
        (await signedBy(buildSessionSignMessage({ address, issuedAt }))) ||
        (await signedBy(buildLegacySessionSignMessage({ address, issuedAt })));
      if (!valid) {
        return replyError('INVALID_SIGNATURE', 'Signature does not match the wallet address', 401);
      }
      return replyEnvelope(ok(createSessionToken(address)));
    } catch (e) {
      if (e instanceof PayloadTooLargeError) {
        return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
      }
      return replyError('SESSION_ERROR', 'Failed to create session', 400);
    }
  });

  /** Likes a comment, by id or under its token's path. */
  const toggleLike = async (
    { req, replyJson, replyError }: RouteContext,
    commentId: string,
  ): Promise<Response> => {
    try {
      const body = await parseJsonBody<{ userAddress?: string }>(req, 2048);
      const userAddress = String(body.userAddress || '').trim();
      if (!isAddress(userAddress)) {
        return replyError('INVALID_ADDRESS', 'Valid Ethereum address required to like', 400);
      }
      const sessionError = requireSocialSession(req, userAddress, 'like');
      if (sessionError)
        return replyError(sessionError.code, sessionError.message, sessionError.status);
      const result = (await repository.toggleCommentLike?.(commentId, userAddress)) ?? {
        liked: false,
        likesCount: 0,
      };
      return replyJson(ok(result));
    } catch (e) {
      if (e instanceof PayloadTooLargeError) {
        return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
      }
      return replyError('LIKE_ERROR', 'Failed to process like', 400);
    }
  };
  router.on('POST', /^\/api\/comments\/([a-zA-Z0-9_-]+)\/like$/, (ctx, m) => toggleLike(ctx, m[1]));
  router.on(
    'POST',
    /^\/api\/tokens\/(0x[a-fA-F0-9]{40})\/comments\/([a-zA-Z0-9_-]+)\/like$/,
    (ctx, m) => toggleLike(ctx, m[2]),
  );

  router.on(
    'POST',
    /^\/api\/comments\/([a-zA-Z0-9_-]+)\/repost$/,
    async ({ req, replyJson, replyError }, repostMatch) => {
      const commentId = repostMatch[1];
      try {
        const body = await parseJsonBody<{ userAddress?: string }>(req, 2048);
        const userAddress = String(body.userAddress || '').trim();
        if (!isAddress(userAddress)) {
          return replyError('INVALID_ADDRESS', 'Valid Ethereum address required to repost', 400);
        }
        const sessionError = requireSocialSession(req, userAddress, 'repost');
        if (sessionError)
          return replyError(sessionError.code, sessionError.message, sessionError.status);
        const result = (await repository.toggleCommentRepost?.(commentId, userAddress)) ?? {
          reposted: false,
          repostsCount: 0,
        };
        return replyJson(ok(result));
      } catch (e) {
        if (e instanceof PayloadTooLargeError) {
          return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
        }
        return replyError('REPOST_ERROR', 'Failed to process repost', 400);
      }
    },
  );

  router.on(
    'POST',
    /^\/api\/(callouts|comments)\/([a-zA-Z0-9_-]+)\/view$/,
    async ({ headers, clientIp, replyError }, viewMatch) => {
      const commentId = viewMatch[2];
      // One view per client and callout per hour, so the count cannot be pumped by reloading.
      const client = crypto.createHash('sha256').update(clientIp).digest('base64url').slice(0, 22);
      const viewKey = `comment-view:${commentId}:${client}`;
      const first =
        (await cache
          .increment(viewKey, 60 * 60 * 1000)
          .catch(() => memoryCache.increment(viewKey, 60 * 60 * 1000))) === 1;
      const viewsCount = (await repository.incrementCommentViews?.(commentId, first)) ?? null;
      if (viewsCount === null) return replyError('NOT_FOUND', 'Callout not found', 404);
      return new Response(
        safeStringify({ success: true, data: { viewsCount }, timestamp: Date.now() }),
        {
          headers,
        },
      );
    },
  );

  router.on(
    'GET',
    /^\/api\/(callouts|comments)\/([a-zA-Z0-9_-]+)$/,
    async ({ url, replyJson, replyError }, calloutDetailMatch) => {
      const calloutId = calloutDetailMatch[2];
      const viewer = url.searchParams.get('viewer') || undefined;
      const item = await repository.getCalloutThread?.(calloutId, viewer);
      if (!item) {
        return replyError('NOT_FOUND', 'Callout not found', 404);
      }
      return replyJson(ok(item));
    },
  );
}

/**
 * GRC-04: erasure is irreversible, so a 24h session token is not enough: the wallet signs the
 * request itself (buildEraseDataSignMessage) within the last 10 minutes. Until
 * LEGACY_SIGNATURES_ACCEPTED_UNTIL, a request without a signature (tabs opened before the release)
 * may still use the wallet's session token.
 */
async function authorizeErasure(
  req: Request,
  address: string,
  body: { issuedAt?: number; signature?: Hex },
): Promise<{ code: string; message: string; status: number } | null> {
  if (!body.signature) {
    if (legacySignaturesAccepted() && sessionAddressFromRequest(req)) {
      return requireSocialSession(req, address, 'delete this data', true);
    }
    return {
      code: 'SIGNATURE_REQUIRED',
      message: 'Sign the delete-my-data message with this wallet (issuedAt and signature)',
      status: 401,
    };
  }
  const issuedAt = Number(body.issuedAt);
  if (!Number.isFinite(issuedAt) || Math.abs(Date.now() - issuedAt) > 10 * 60 * 1000) {
    return {
      code: 'EXPIRED_SIGNATURE',
      message: 'Delete request is missing issuedAt or is older than 10 minutes',
      status: 401,
    };
  }
  const signed = await verifyMessage({
    address: address as Address,
    message: buildEraseDataSignMessage({ address, issuedAt }),
    signature: body.signature,
  }).catch(() => false);
  return signed
    ? null
    : {
        code: 'INVALID_SIGNATURE',
        message: 'Signature does not match the wallet address',
        status: 403,
      };
}

/**
 * Wallets allowed to take the protocol's own names (BRAND_HANDLES), from BRAND_HANDLE_OWNERS: a
 * comma-separated list of addresses. Unset, no wallet can take them.
 */
function brandHandleOwners(): Set<string> {
  return new Set(
    (process.env.BRAND_HANDLE_OWNERS ?? '')
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter((a) => isAddress(a)),
  );
}

/** checkHandle, with brand names allowed for the protocol's own wallets. */
function checkHandleFor(raw: string, address?: string): ReturnType<typeof checkHandle> {
  const check = checkHandle(raw);
  if (
    !check.ok &&
    check.reason === 'brand' &&
    address &&
    brandHandleOwners().has(address.toLowerCase())
  ) {
    return { ok: true, handle: normalizeHandle(raw) };
  }
  return check;
}
