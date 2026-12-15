import { cacheHeader, readThrough } from '../../../core/http/cached-reply';
import type { Router } from '../../../core/http/router';
import type { AppContainer } from '../../../app/container';

/** GET /api/tokens/:address/card.png?ref=<code>: the token's share card, cached 2 minutes. */
export function registerTokenCardRoutes(router: Router, deps: AppContainer): void {
  const { cache, tokenCardService } = deps;
  router.on(
    ['GET', 'HEAD'],
    /^\/api\/tokens\/(0x[a-fA-F0-9]{40})\/card\.png$/,
    ({ req, url, headers, replyCatching }, [, address]) =>
      replyCatching(async () => {
        const ref = url.searchParams.get('ref');
        const key = `token:card:${address.toLowerCase()}:${ref ?? ''}`;
        const { value, hit } = await readThrough(cache, key, 120, async () =>
          Buffer.from(await tokenCardService.png(address as `0x${string}`, ref)).toString('base64'),
        );
        const png = Buffer.from(value, 'base64');
        return new Response(req.method === 'HEAD' ? null : new Uint8Array(png), {
          headers: {
            ...headers,
            ...cacheHeader(hit),
            'Content-Type': 'image/png',
            'Content-Length': String(png.byteLength),
            'Cache-Control': 'public, max-age=120',
            'Cross-Origin-Resource-Policy': 'cross-origin',
          },
        });
      }),
  );
}
