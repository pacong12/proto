import { isAddress, ok } from '@goton/shared-types';
import { parseJsonBody, PayloadTooLargeError, requireSocialSession } from '../../../core';
import { cacheHeader, readThrough } from '../../../core/http/cached-reply';
import type { Router } from '../../../core/http/router';
import type { AppContainer } from '../../../app/container';

/** How many race standings the board returns. */
const RACE_TOP = 50;

/** HTTP routes of the referrals module: off-chain, first-touch referral attribution. */
export function registerReferralsRoutes(router: Router, deps: AppContainer): void {
  const {
    repository,
    cache,
    inviteCardService,
    referralRewardsService,
    referralRaceService,
    referralClaimsService,
  } = deps;

  // GET /api/referrals/:wallet/card.png — the wallet's shareable invite card.
  router.on(
    ['GET', 'HEAD'],
    /^\/api\/referrals\/(0x[a-fA-F0-9]{40})\/card\.png$/,
    ({ req, headers, replyCatching }, [, wallet]) =>
      replyCatching(async () => {
        const address = wallet.toLowerCase();
        const { value, hit } = await readThrough(cache, `referral:card:${address}`, 300, async () =>
          Buffer.from(await inviteCardService.png(address)).toString('base64'),
        );
        const png = Buffer.from(value, 'base64');
        return new Response(req.method === 'HEAD' ? null : new Uint8Array(png), {
          headers: {
            ...headers,
            ...cacheHeader(hit),
            'Content-Type': 'image/png',
            'Content-Length': String(png.byteLength),
            'Cache-Control': 'public, max-age=300',
            'Cross-Origin-Resource-Policy': 'cross-origin',
          },
        });
      }),
  );

  // GET /api/referrals/rewards?referrer=0x.. — the referrer's accrued rewards (ADR 004).
  router.on('GET', '/api/referrals/rewards', async ({ url, replyError, replyEnvelope }) => {
    const referrer = url.searchParams.get('referrer') ?? '';
    if (!isAddress(referrer)) {
      return replyError('INVALID_ADDRESS', 'A valid referrer is required', 400);
    }
    const { value } = await readThrough(
      cache,
      `referral:rewards:${referrer.toLowerCase()}`,
      60,
      () => referralRewardsService.forReferrer(referrer),
    );
    return replyEnvelope(ok(value));
  });

  // GET /api/referrals/race[?referrer=0x..] — the Referral Race rules and standings (top 50), and
  // the referrer's own entry when it is given. Standings are provisional until the team review.
  router.on('GET', '/api/referrals/race', async ({ url, replyError, replyEnvelope }) => {
    const referrer = url.searchParams.get('referrer');
    if (referrer !== null && !isAddress(referrer)) {
      return replyError('INVALID_ADDRESS', 'A valid referrer is required', 400);
    }
    const { value: board } = await readThrough(cache, 'referral:race', 300, () =>
      referralRaceService.board(),
    );
    const own = referrer
      ? (board.standings.find((s) => s.referrer === referrer.toLowerCase()) ?? null)
      : null;
    return replyEnvelope(
      ok({
        ...board,
        referrers: board.standings.length,
        standings: board.standings.slice(0, RACE_TOP),
        you: own,
      }),
    );
  });

  // GET /api/referrals/claims/<chainId>/<epoch>.json — a whole claims tree (the setRoot uri).
  router.on(
    'GET',
    /^\/api\/referrals\/claims\/(\d{1,10})\/(\d{1,6})\.json$/,
    async ({ replyError, replyJson }, [, chainId, epoch]) => {
      const tree = await referralClaimsService.tree(Number(chainId), Number(epoch));
      if (!tree) return replyError('NOT_FOUND', 'No such claims tree', 404);
      return replyJson(tree);
    },
  );

  // GET /api/referrals/claims?account=0x.. — the account's claim proofs on each chain (ADR 004
  // phase 2), under the two newest trees; the app uses the one whose root is on-chain.
  router.on('GET', '/api/referrals/claims', async ({ url, replyError, replyEnvelope }) => {
    const account = url.searchParams.get('account') ?? '';
    if (!isAddress(account)) {
      return replyError('INVALID_ADDRESS', 'A valid account is required', 400);
    }
    return replyEnvelope(ok({ claims: await referralClaimsService.forAccount(account) }));
  });

  // GET /api/referrals?referrer=0x.. — how many wallets this referrer has referred.
  router.on('GET', '/api/referrals', async ({ url, replyError, replyEnvelope }) => {
    const referrer = url.searchParams.get('referrer') ?? '';
    if (!isAddress(referrer)) {
      return replyError('INVALID_ADDRESS', 'A valid referrer is required', 400);
    }
    const stats = (await repository.getReferralStats?.(referrer)) ?? { count: 0, referees: [] };
    return replyEnvelope(ok(stats));
  });

  // POST /api/referrals — attribute the connected wallet (referee) to a referrer, first-touch.
  router.on('POST', '/api/referrals', async ({ req, replyError, replyJson }) => {
    try {
      const body = await parseJsonBody<{ referee?: string; referrer?: string }>(req, 1024);
      const referee = String(body.referee ?? '').trim();
      const referrer = String(body.referrer ?? '').trim();
      if (!isAddress(referee) || !isAddress(referrer)) {
        return replyError('INVALID_ADDRESS', 'Valid referee and referrer are required', 400);
      }
      if (referee.toLowerCase() === referrer.toLowerCase()) {
        return replyError('INVALID_REFERRAL', 'You cannot refer yourself', 400);
      }
      // Attribution is first-touch and permanent, so only the referee's own session may record it
      // (GT-09): otherwise anyone could claim every wallet first and lock out its real referrer.
      const sessionError = requireSocialSession(req, referee, 'record a referral', true);
      if (sessionError)
        return replyError(sessionError.code, sessionError.message, sessionError.status);
      const recorded = (await repository.recordReferral?.(referee, referrer, Date.now())) ?? false;
      return replyJson(ok({ recorded }), recorded ? 201 : 200);
    } catch (e) {
      if (e instanceof PayloadTooLargeError) {
        return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
      }
      return replyError('REFERRAL_ERROR', 'Failed to record referral', 400);
    }
  });
}
