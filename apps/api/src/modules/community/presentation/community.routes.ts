import { ok } from '@goton/shared-types';
import { parseJsonBody, PayloadTooLargeError } from '../../../core';
import { sessionAddressFromRequest } from '../../../core/auth';
import type { Router, RouteContext } from '../../../core/http/router';
import type { CommunityService } from '../application/community.service';
import type { CommunityReportKind } from '../application/community-store.port';

/** A topic body (4,000 characters) in UTF-8 plus JSON fits well under this. */
const MAX_BODY_BYTES = 32_768;

const KINDS: Record<string, CommunityReportKind> = {
  messages: 'message',
  topics: 'topic',
  replies: 'reply',
};

const intParam = (value: string | null): number | null => {
  if (value === null || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
};

/**
 * HTTP routes of the community space. Reading is public; writing needs a wallet session
 * (`Authorization: Bearer <token>` from POST /api/auth/session), whose wallet is the author.
 *   GET    /api/community/messages?after=&before=&limit=   chat messages, oldest first
 *   POST   /api/community/messages                          { content }
 *   GET    /api/community/topics?offset=&limit=             topics, latest activity first
 *   POST   /api/community/topics                            { title, body }
 *   GET    /api/community/topics/:id                        topic with its replies
 *   POST   /api/community/topics/:id/replies                { content }
 *   POST   /api/community/{messages|topics|replies}/:id/report
 *   DELETE /api/community/{messages|topics|replies}/:id     moderators
 *   POST   /api/community/mutes                             moderators: { address, minutes }
 *   GET    /api/community/me                                the session wallet's standing
 */
export function registerCommunityRoutes(
  router: Router,
  deps: { communityService: CommunityService },
): void {
  const { communityService: community } = deps;

  /** Runs `run` as the session wallet, or replies 401 without one. */
  const asWallet = (
    ctx: RouteContext,
    run: (wallet: string) => Promise<Response> | Response,
  ): Promise<Response> => {
    const wallet = sessionAddressFromRequest(ctx.req);
    if (!wallet) {
      return Promise.resolve(
        ctx.replyError('SESSION_REQUIRED', 'Sign in with your wallet to take part', 401),
      );
    }
    return ctx.replyCatching(async () => run(wallet));
  };

  const readBody = async <T>(ctx: RouteContext): Promise<T | Response> => {
    try {
      return await parseJsonBody<T>(ctx.req, MAX_BODY_BYTES);
    } catch (e) {
      if (e instanceof PayloadTooLargeError) {
        return ctx.replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
      }
      return ctx.replyError('BAD_REQUEST', 'Malformed JSON payload', 400);
    }
  };

  router.on('GET', '/api/community/messages', (ctx) =>
    ctx.replyCatching(async () => {
      const p = ctx.url.searchParams;
      return ctx.replyEnvelope(
        ok(
          community.messages({
            after: intParam(p.get('after')),
            before: intParam(p.get('before')),
            limit: intParam(p.get('limit')) ?? undefined,
          }),
        ),
      );
    }),
  );

  router.on('POST', '/api/community/messages', (ctx) =>
    asWallet(ctx, async (wallet) => {
      const body = await readBody<{ content?: unknown }>(ctx);
      if (body instanceof Response) return body;
      const message = await community.postMessage(wallet, String(body.content ?? ''));
      return ctx.replyJson(ok(message), 201);
    }),
  );

  router.on('GET', '/api/community/topics', (ctx) =>
    ctx.replyCatching(async () => {
      const p = ctx.url.searchParams;
      return ctx.replyEnvelope(
        ok(
          community.topics({
            offset: intParam(p.get('offset')) ?? 0,
            limit: intParam(p.get('limit')) ?? undefined,
          }),
        ),
      );
    }),
  );

  router.on('POST', '/api/community/topics', (ctx) =>
    asWallet(ctx, async (wallet) => {
      const body = await readBody<{ title?: unknown; body?: unknown }>(ctx);
      if (body instanceof Response) return body;
      const topic = await community.postTopic(
        wallet,
        String(body.title ?? ''),
        String(body.body ?? ''),
      );
      return ctx.replyJson(ok(topic), 201);
    }),
  );

  router.on('GET', /^\/api\/community\/topics\/(\d+)$/, (ctx, match) =>
    ctx.replyCatching(async () => ctx.replyEnvelope(ok(community.topicDetail(Number(match[1]))))),
  );

  router.on('POST', /^\/api\/community\/topics\/(\d+)\/replies$/, (ctx, match) =>
    asWallet(ctx, async (wallet) => {
      const body = await readBody<{ content?: unknown }>(ctx);
      if (body instanceof Response) return body;
      const reply = await community.postReply(wallet, Number(match[1]), String(body.content ?? ''));
      return ctx.replyJson(ok(reply), 201);
    }),
  );

  router.on('POST', /^\/api\/community\/(messages|topics|replies)\/(\d+)\/report$/, (ctx, match) =>
    asWallet(ctx, async (wallet) => {
      const created = await community.report(wallet, KINDS[match[1]], Number(match[2]));
      return ctx.replyEnvelope(ok({ reported: true, duplicate: !created }));
    }),
  );

  router.on('DELETE', /^\/api\/community\/(messages|topics|replies)\/(\d+)$/, (ctx, match) =>
    asWallet(ctx, (wallet) => {
      community.remove(wallet, KINDS[match[1]], Number(match[2]));
      return ctx.replyEnvelope(ok({ removed: true }));
    }),
  );

  router.on('POST', '/api/community/mutes', (ctx) =>
    asWallet(ctx, async (wallet) => {
      const body = await readBody<{ address?: unknown; minutes?: unknown }>(ctx);
      if (body instanceof Response) return body;
      const until = community.mute(wallet, String(body.address ?? ''), Number(body.minutes));
      return ctx.replyEnvelope(ok({ mutedUntil: until }));
    }),
  );

  router.on('GET', '/api/community/me', (ctx) =>
    asWallet(ctx, (wallet) => ctx.replyEnvelope(ok(community.viewer(wallet)))),
  );
}
