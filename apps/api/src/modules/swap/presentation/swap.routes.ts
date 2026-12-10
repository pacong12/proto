import { ok } from '@goton/shared-types';
import { parseJsonBody, PayloadTooLargeError } from '../../../core';
import type { Router } from '../../../core/http/router';
import type { AppContainer } from '../../../app/container';

/** A quote with its route and Permit2 data fits well under this. */
const MAX_BODY_BYTES = 65_536;

/**
 * HTTP routes of the swap module: external swaps routed by the Uniswap Trading API.
 *   GET  /api/swap/status    whether swaps are enabled (an API key is configured)
 *   POST /api/swap/approval  the Permit2 approval to send first, or null
 *   POST /api/swap/quote     a quote, plus the Permit2 data to sign for an ERC-20 input
 *   POST /api/swap/build     the checked swap transaction for the wallet to send
 */
export function registerSwapRoutes(router: Router, deps: AppContainer): void {
  const { externalSwapService } = deps;

  router.on('GET', '/api/swap/status', ({ replyEnvelope }) =>
    replyEnvelope(ok({ enabled: externalSwapService.enabled })),
  );

  const post = (path: string, run: (body: unknown) => Promise<unknown>) =>
    router.on('POST', path, async ({ req, replyError, replyEnvelope, replyCatching }) => {
      let body: unknown;
      try {
        body = await parseJsonBody<unknown>(req, MAX_BODY_BYTES);
      } catch (e) {
        if (e instanceof PayloadTooLargeError) {
          return replyError('PAYLOAD_TOO_LARGE', 'Payload exceeds maximum allowed size', 413);
        }
        return replyError('BAD_REQUEST', 'Malformed JSON payload', 400);
      }
      return replyCatching(async () => replyEnvelope(ok(await run(body))));
    });

  post('/api/swap/approval', (body) => externalSwapService.approval(body));
  post('/api/swap/quote', (body) => externalSwapService.quote(body));
  post('/api/swap/build', (body) => externalSwapService.build(body));
}
