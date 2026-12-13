import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import worker, { maintenanceMode, type Env } from '../worker';

const ASSET_BODY = '<!doctype html><title>app</title>';

function makeEnv(vars: Partial<Env> = {}): Env {
  return {
    ASSETS: { fetch: async () => new Response(ASSET_BODY, { status: 200 }) },
    ...vars,
  };
}

const get = (path: string, env: Env, headers: Record<string, string> = {}) =>
  worker.fetch(new Request(`https://goton.fun${path}`, { headers }), env);

describe('edge worker maintenance mode', () => {
  it('treats unknown or missing values as off', () => {
    expect(maintenanceMode(makeEnv())).toBe('off');
    expect(maintenanceMode(makeEnv({ MAINTENANCE_MODE: 'yes' }))).toBe('off');
    expect(maintenanceMode(makeEnv({ MAINTENANCE_MODE: ' FULL ' }))).toBe('full');
  });

  it('serves pages normally when off', async () => {
    const res = await get('/launchpad', makeEnv());
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(ASSET_BODY);
  });

  it('reports the banner state without caching', async () => {
    const res = await get(
      '/site-status.json',
      makeEnv({ MAINTENANCE_MODE: 'banner', MAINTENANCE_MESSAGE: ' Upgrade at 14:00 UTC ' }),
    );
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ maintenance: 'banner', message: 'Upgrade at 14:00 UTC' });
  });

  it('keeps pages up in banner mode', async () => {
    const res = await get('/launchpad', makeEnv({ MAINTENANCE_MODE: 'banner' }));
    expect(res.status).toBe(200);
  });

  it('answers every page with an escaped 503 page in full mode', async () => {
    const res = await get(
      '/token/0xabc',
      makeEnv({ MAINTENANCE_MODE: 'full', MAINTENANCE_MESSAGE: '<script>x</script>' }),
    );
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toBe('1800');
    const html = await res.text();
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(html).not.toContain('<script>x');
  });

  it('lets the bypass token through and remembers it in a cookie', async () => {
    const env = makeEnv({ MAINTENANCE_MODE: 'full', MAINTENANCE_BYPASS_TOKEN: 's3cret' });

    const wrong = await get('/launchpad?maintenance_bypass=nope', env);
    expect(wrong.status).toBe(503);

    const redirect = await get('/launchpad?maintenance_bypass=s3cret&x=1', env);
    expect(redirect.status).toBe(302);
    expect(redirect.headers.get('location')).toBe('/launchpad?x=1');
    expect(redirect.headers.get('set-cookie')).toContain('maintenance_bypass=s3cret');
    expect(redirect.headers.get('set-cookie')).toContain('HttpOnly');

    const withCookie = await get('/launchpad', env, { cookie: 'a=1; maintenance_bypass=s3cret' });
    expect(withCookie.status).toBe(200);
  });

  it('never accepts an empty bypass token', async () => {
    const env = makeEnv({ MAINTENANCE_MODE: 'full', MAINTENANCE_BYPASS_TOKEN: '  ' });
    expect((await get('/?maintenance_bypass=', env)).status).toBe(503);
    expect((await get('/', env, { cookie: 'maintenance_bypass=' })).status).toBe(503);
  });
});

describe('edge worker coming soon mode', () => {
  const soon = (vars: Partial<Env> = {}) => makeEnv({ MAINTENANCE_MODE: 'soon', ...vars });

  it('accepts the spellings of soon', () => {
    for (const v of ['soon', ' Coming-Soon ', 'coming_soon']) {
      expect(maintenanceMode(makeEnv({ MAINTENANCE_MODE: v }))).toBe('soon');
    }
  });

  it('answers every app page with the coming-soon page, unindexed and uncached', async () => {
    for (const path of ['/', '/launchpad', '/token/0xabc', '/create', '/sitemap.xml']) {
      const res = await get(path, soon());
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(res.headers.get('x-robots-tag')).toBe('noindex');
      const html = await res.text();
      expect(html).toContain('Coming soon');
      expect(html).not.toContain(ASSET_BODY);
    }
  });

  it('escapes the custom message and links the configured docs', async () => {
    const res = await get(
      '/',
      soon({ MAINTENANCE_MESSAGE: '<b>Launch</b> on Friday', DOCS_URL: 'https://docs.example/' }),
    );
    const html = await res.text();
    expect(html).toContain('&lt;b&gt;Launch&lt;/b&gt; on Friday');
    expect(html).not.toContain('<b>Launch');
    expect(html).toContain('href="https://docs.example"');
    expect(html).toContain('href="https://x.com/gotonfun"');
  });

  it('keeps the files the page and link previews need public', async () => {
    for (const path of ['/favicon.svg', '/logo-pink.svg', '/opengraph-image.png', '/robots.txt']) {
      expect(await (await get(path, soon())).text()).toBe(ASSET_BODY);
    }
  });

  it('lets the team in with the bypass token', async () => {
    const env = soon({ MAINTENANCE_BYPASS_TOKEN: 's3cret' });
    expect(await (await get('/launchpad', env)).text()).toContain('Coming soon');
    const redirect = await get('/launchpad?maintenance_bypass=s3cret', env);
    expect(redirect.status).toBe(302);
    const withCookie = await get('/launchpad', env, { cookie: 'maintenance_bypass=s3cret' });
    expect(await withCookie.text()).toBe(ASSET_BODY);
  });

  it('reports soon in site-status.json', async () => {
    expect(await (await get('/site-status.json', soon())).json()).toEqual({
      maintenance: 'soon',
      message: '',
    });
  });
});

describe('edge worker indexing', () => {
  it('marks development workers noindex', async () => {
    const res = await get('/launchpad', makeEnv({ NOINDEX: 'true' }));
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });

  it('leaves production indexable', async () => {
    const res = await get('/launchpad', makeEnv());
    expect(res.headers.get('x-robots-tag')).toBeNull();
  });
});

describe('edge worker www redirect', () => {
  it('sends www to the apex with a permanent redirect, keeping path and query', async () => {
    const res = await worker.fetch(new Request('https://www.goton.fun/sitemap.xml?x=1'), makeEnv());
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://goton.fun/sitemap.xml?x=1');
  });

  it('serves the apex directly', async () => {
    expect((await get('/launchpad', makeEnv())).status).toBe(200);
  });
});

describe('edge worker dotfile guard', () => {
  it('serves /.well-known/security.txt', async () => {
    expect((await get('/.well-known/security.txt', makeEnv())).status).toBe(200);
  });

  it('still blocks other dotfiles', async () => {
    expect((await get('/.env', makeEnv())).status).toBe(404);
    expect((await get('/.git/config', makeEnv())).status).toBe(404);
  });
});

describe('edge worker legal redirects', () => {
  it('sends legal pages to the docs site with a permanent redirect', async () => {
    const res = await get('/terms', makeEnv());
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://docs.goton.fun/terms-of-service');
    expect((await get('/cookie-policy/', makeEnv())).headers.get('location')).toBe(
      'https://docs.goton.fun/cookie-policy',
    );
  });

  it('uses the docs URL of the environment', async () => {
    const res = await get(
      '/privacy',
      makeEnv({ DOCS_URL: 'https://proto-docs-dev.example.workers.dev/' }),
    );
    expect(res.headers.get('location')).toBe(
      'https://proto-docs-dev.example.workers.dev/privacy-policy',
    );
  });

  it('leaves other paths alone', async () => {
    expect((await get('/terms-and-more', makeEnv())).status).toBe(200);
  });
});

describe('edge worker caching', () => {
  const assetEnv = (contentType: string) =>
    makeEnv({
      ASSETS: {
        fetch: async () =>
          new Response('x', { status: 200, headers: { 'content-type': contentType } }),
      },
    });

  it('marks hashed build files immutable', async () => {
    const res = await get('/assets/index-abc123.js', assetEnv('text/javascript'));
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  });

  it('revalidates HTML so a deploy shows up at once', async () => {
    const res = await get('/launchpad', assetEnv('text/html; charset=utf-8'));
    expect(res.headers.get('cache-control')).toBe('no-cache');
  });

  it('sends the same security headers on every page', async () => {
    for (const path of ['/launchpad', '/memestock', '/assets/a.js']) {
      const res = await get(path, assetEnv('text/html'));
      expect(res.headers.get('strict-transport-security'), path).toContain('max-age=');
      expect(res.headers.get('content-security-policy'), path).toContain("frame-ancestors 'none'");
    }
  });
});

describe('Telegram Mini App entry', () => {
  const html = () =>
    makeEnv({
      ASSETS: {
        fetch: async () =>
          new Response('<html><head></head></html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          }),
      },
    });

  it('lets only Telegram Web frame /tg, and keeps it out of search', async () => {
    const res = await get('/tg', html());
    expect(res.status).toBe(200);
    expect(res.headers.get('x-frame-options')).toBeNull();
    expect(res.headers.get('content-security-policy')).toContain(
      'frame-ancestors https://web.telegram.org',
    );
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
  });

  it('keeps every other page unframeable', async () => {
    for (const path of ['/', '/launchpad', '/tg/x']) {
      const res = await get(path, html());
      expect(res.headers.get('x-frame-options'), path).toBe('DENY');
      expect(res.headers.get('content-security-policy'), path).toContain("frame-ancestors 'none'");
    }
  });
});

describe('CSP parity between the worker and the nginx fallback', () => {
  it('serves the same enforced CSP from both, so the fallback never relaxes it', async () => {
    const res = await get('/launchpad', makeEnv());
    const workerCsp = res.headers.get('content-security-policy');
    expect(workerCsp).toBeTruthy();
    expect(workerCsp).not.toContain("'unsafe-eval'");

    const nginx = readFileSync(
      fileURLToPath(new URL('../apps/frontoffice/nginx.conf', import.meta.url)),
      'utf8',
    );
    const m = nginx.match(/Content-Security-Policy "([^"]*)"/);
    expect(m, 'nginx.conf has a CSP header').toBeTruthy();
    expect(m![1]).toBe(workerCsp);
  });
});

describe('edge worker RPC proxy', () => {
  const rpc = (
    body: unknown,
    init: { origin?: string | null; method?: string; path?: string } = {},
  ) => {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (init.origin !== null) headers.origin = init.origin ?? 'https://goton.fun';
    return worker.fetch(
      new Request(`https://goton.fun${init.path ?? '/rpc/robinhood'}`, {
        method: init.method ?? 'POST',
        headers,
        body: init.method === 'GET' ? undefined : JSON.stringify(body),
      }),
      makeEnv(),
    );
  };

  it('forwards read calls to the chain RPC unchanged', async () => {
    const calls: { url: string; body: string }[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body) });
      return new Response('{"jsonrpc":"2.0","id":1,"result":"0x10"}', { status: 200 });
    }) as typeof fetch;
    try {
      const res = await rpc({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ jsonrpc: '2.0', id: 1, result: '0x10' });
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(calls).toHaveLength(1);
      expect(calls[0]!.url).toBe('https://rpc.mainnet.chain.robinhood.com');
      expect(JSON.parse(calls[0]!.body).method).toBe('eth_blockNumber');
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('refuses other sites, other verbs, unknown chains and write methods', async () => {
    const call = { jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] };
    expect((await rpc(call, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await rpc(call, { origin: null })).status).toBe(403);
    expect((await rpc(call, { method: 'GET' })).status).toBe(405);
    expect((await rpc(call, { path: '/rpc/nowhere' })).status).toBe(404);
    const send = { jsonrpc: '2.0', id: 1, method: 'eth_sendRawTransaction', params: ['0x00'] };
    expect((await rpc(send)).status).toBe(403);
    // One disallowed call in a batch refuses the whole batch.
    expect((await rpc([call, send])).status).toBe(403);
    expect((await rpc(Array.from({ length: 21 }, () => call))).status).toBe(400);
  });
});
