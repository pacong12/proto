import { canonicalPath, seoChainName } from './packages/shared-types/src/constants/seo';
import {
  applyContent,
  applyMeta,
  appRoute,
  buildSitemap,
  pageContent,
  pageMeta,
  pnlPageMeta,
  invitePageMeta,
  profilePageMeta,
  type ListedToken,
  type SeoToken,
} from './seo';
import type { PnlShare } from './packages/shared-types/src/domain/pnl';

export interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  // Set to 'true' in wrangler.toml [vars] to send CSP as Report-Only.
  // Use this in staging before enforcing in production.
  // Backend API URL on VPS (e.g. https://api.goton.cloud)
  BACKEND_API_URL?: string;
  // Set to 'true' in wrangler.toml [vars] to send CSP as Report-Only.
  // Use this in staging before enforcing in production.
  CSP_REPORT_ONLY?: string;
  // Optional endpoint for CSP violation reports.
  CSP_REPORT_URI?: string;
  // Maintenance switch, set in the Cloudflare dashboard (Settings > Variables) without a rebuild:
  //   off (default) | banner (site works, app shows a notice) | full (503 page for every visitor)
  //   | soon (a branded coming-soon page for every visitor, before launch)
  MAINTENANCE_MODE?: string;
  // Optional text for the banner / maintenance / coming-soon page (plain text, HTML is escaped).
  MAINTENANCE_MESSAGE?: string;
  // Optional secret: open any page with ?maintenance_bypass=<token> to use the site during `full` or `soon`.
  MAINTENANCE_BYPASS_TOKEN?: string;
  // 'true' on non-production workers (development) to keep them out of search results.
  NOINDEX?: string;
  // Docs origin for legal-page redirects (production https://docs.goton.fun).
  DOCS_URL?: string;
}

/** Legal documents are served by the docs site; old app paths redirect there permanently. */
const LEGAL_REDIRECTS: Record<string, string> = {
  '/terms-of-service': '/terms-of-service',
  '/terms': '/terms-of-service',
  '/privacy-policy': '/privacy-policy',
  '/privacy': '/privacy-policy',
  '/cookie-policy': '/cookie-policy',
  '/cookies': '/cookie-policy',
  '/cookie': '/cookie-policy',
};

export function legalRedirect(pathname: string, env: Env): Response | null {
  const target = LEGAL_REDIRECTS[pathname.replace(/\/$/, '') || '/'];
  if (!target) return null;
  let docs = env.DOCS_URL || 'https://docs.goton.fun';
  while (docs.endsWith('/')) docs = docs.slice(0, -1);
  return Response.redirect(`${docs}${target}`, 301);
}

/** Files served on goton.fun that are for crawlers and agents rather than search results. */
const NOT_SEARCH_PAGES = new Set(['/sitemap.xml', '/llms.txt', '/tg']);

/**
 * The Telegram Mini App entry (the bot's menu button opens it). Telegram Web shows mini apps in an
 * iframe, so this one page may be framed by web.telegram.org; every other page stays unframeable.
 * The mobile and desktop Telegram apps use a webview and need no exception.
 */
const TELEGRAM_MINI_APP_PATH = '/tg';
const TELEGRAM_WEB_ORIGIN = 'https://web.telegram.org';

type MaintenanceMode = 'off' | 'banner' | 'full' | 'soon';

const BYPASS_COOKIE = 'maintenance_bypass';
const DEFAULT_MAINTENANCE_MESSAGE =
  'We are performing scheduled maintenance. Trading and launches will be back shortly.';

export function maintenanceMode(env: Env): MaintenanceMode {
  const mode = (env.MAINTENANCE_MODE ?? '').trim().toLowerCase();
  if (mode === 'soon' || mode === 'coming-soon' || mode === 'coming_soon') return 'soon';
  return mode === 'banner' || mode === 'full' ? mode : 'off';
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

function hasBypassCookie(request: Request, token: string): boolean {
  const cookies = request.headers.get('cookie') ?? '';
  return cookies.split(';').some((c) => c.trim() === `${BYPASS_COOKIE}=${token}`);
}

function maintenancePage(message: string): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>Under maintenance</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<style>
  :root { color-scheme: light dark; --bg: #fafafa; --fg: #18181b; --muted: #71717a; --accent: #ec4899; }
  @media (prefers-color-scheme: dark) { :root { --bg: #09090b; --fg: #fafafa; --muted: #a1a1aa; } }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--fg);
    font-family: Poppins, -apple-system, system-ui, sans-serif; padding: 24px; box-sizing: border-box; }
  main { max-width: 32rem; text-align: center; }
  .code { font-size: 4rem; font-weight: 900; letter-spacing: -0.05em; color: var(--accent); margin: 0; }
  h1 { font-size: 1.5rem; margin: 0.5rem 0; }
  p { color: var(--muted); line-height: 1.6; }
</style>
</head>
<body>
<main>
  <p class="code">503</p>
  <h1>Under maintenance</h1>
  <p>${escapeHtml(message)}</p>
  <p>Your funds are on-chain and unaffected. Please check back soon.</p>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Retry-After': '1800',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    },
  });
}

const DEFAULT_COMING_SOON_MESSAGE =
  'The goton launchpad opens soon on Robinhood Chain, Arc, Elysium and Ink.';

/** Files the coming-soon page itself needs (and link previews), served even while the gate is up. */
const SOON_PUBLIC_PATHS = new Set([
  '/favicon.svg',
  '/logo-pink.svg',
  '/logo-white.svg',
  '/opengraph-image.png',
  '/robots.txt',
]);

/** The pre-launch page every visitor sees in `soon` mode: the brand, one line, and where to follow along. */
function comingSoonPage(message: string, env: Env): Response {
  let docs = env.DOCS_URL || 'https://docs.goton.fun';
  while (docs.endsWith('/')) docs = docs.slice(0, -1);
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>goton | Coming soon</title>
<meta name="description" content="${escapeHtml(message)}" />
<meta property="og:title" content="goton | Coming soon" />
<meta property="og:description" content="${escapeHtml(message)}" />
<meta property="og:image" content="/opengraph-image.png" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<style>
  :root { color-scheme: dark; --bg: #09090b; --fg: #fafafa; --muted: #a1a1aa; --accent: #e7239f; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; color: var(--fg);
    font-family: Poppins, -apple-system, system-ui, sans-serif;
    background: radial-gradient(ellipse 70% 55% at 50% 0%, rgba(231, 35, 159, 0.22), transparent 70%), var(--bg); }
  main { max-width: 34rem; text-align: center; }
  img { width: 72px; height: auto; }
  .kicker { margin: 28px 0 0; font-size: 0.8rem; letter-spacing: 0.3em; text-transform: uppercase; color: var(--accent); }
  h1 { margin: 10px 0 14px; font-size: clamp(2.5rem, 8vw, 4.25rem); line-height: 1; letter-spacing: -0.04em; }
  p { margin: 0; color: var(--muted); line-height: 1.6; }
  nav { margin-top: 28px; display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  a { color: var(--fg); text-decoration: none; padding: 10px 18px; border-radius: 999px; border: 1px solid #3f3f46; }
  a.primary { background: var(--accent); border-color: var(--accent); }
</style>
</head>
<body>
<main>
  <img src="/logo-pink.svg" alt="goton" />
  <p class="kicker">goton.fun</p>
  <h1>Coming soon</h1>
  <p>${escapeHtml(message)}</p>
  <nav>
    <a class="primary" href="https://x.com/gotonfun" rel="noopener">Follow on X</a>
    <a href="${escapeHtml(docs)}" rel="noopener">Read the docs</a>
  </nav>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    },
  });
}

/**
 * Hash an IP address before logging to avoid storing raw PII (fix MED-04).
 * Returns a 16-character hex string (truncated SHA-256) sufficient for log
 * correlation without being reversible to the original address.
 */
async function hashIp(ip: string): Promise<string> {
  try {
    const data = new TextEncoder().encode(ip);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    // First 8 bytes (64 bits) give 16 hex chars: unique enough for sessions.
    return hashArray
      .slice(0, 8)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return 'unknown';
  }
}

/**
 * Build a Content-Security-Policy header suited for a Web3 SPA (fix LOW-01).
 *
 * Allows:
 *   script-src  - self + blob (Vite dynamic imports)
 *   connect-src - self + Robinhood RPC nodes + WalletConnect relays
 *   img-src     - self + data URIs + IPFS gateways
 *   frame-ancestors - none (consistent with X-Frame-Options: DENY); Telegram Web for the mini app
 */
function buildCsp(reportUri?: string, frameAncestors = "'none'"): string {
  const directives: string[] = [
    "default-src 'self'",
    // static.cloudflareinsights.com: Cloudflare Web Analytics beacon (cookie-free), injected by Cloudflare.
    // www.googletagmanager.com: Tag Manager and gtag.js, loaded only after cookie consent.
    "script-src 'self' 'unsafe-inline' blob: https://static.cloudflareinsights.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com https://fonts.reown.com data:",
    [
      "connect-src 'self' https: wss:",
      'https://rpc.mainnet.chain.robinhood.com',
      'https://rpc.mainnet.arc.io',
      'https://*.arc.io',
      'https://arc.drpc.org',
      'https://*.drpc.org',
      'wss://relay.walletconnect.com',
      'wss://relay.walletconnect.org',
      'https://*.walletconnect.com',
      'https://*.walletconnect.org',
      'https://api.coingecko.com',
    ].join(' '),
    "img-src 'self' data: blob: https:",
    "frame-src 'self' https://secure.walletconnect.org https://verify.walletconnect.org https://*.walletconnect.com https://*.reown.com",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    `frame-ancestors ${frameAncestors}`,
    "form-action 'self'",
    'upgrade-insecure-requests',
  ];
  if (reportUri) {
    directives.push(`report-uri ${reportUri}`);
  }
  return directives.join('; ');
}

/**
 * Same-origin JSON-RPC proxies for chains whose public RPC hostname some ISPs block (several
 * Indonesian ISPs answer rpc.mainnet.chain.robinhood.com with a block page). The app falls back to
 * /rpc/<slug> when the direct RPC fails. Read methods only, from this site's own pages only, so the
 * worker never becomes an open relay or a way to send transactions.
 */
export const RPC_PROXY_UPSTREAMS: Readonly<Record<string, string>> = {
  robinhood: 'https://rpc.mainnet.chain.robinhood.com',
};

const RPC_PROXY_METHODS = new Set([
  'eth_chainId',
  'net_version',
  'eth_blockNumber',
  'eth_call',
  'eth_estimateGas',
  'eth_gasPrice',
  'eth_maxPriorityFeePerGas',
  'eth_feeHistory',
  'eth_getBalance',
  'eth_getCode',
  'eth_getStorageAt',
  'eth_getTransactionCount',
  'eth_getTransactionByHash',
  'eth_getTransactionReceipt',
  'eth_getBlockByNumber',
  'eth_getBlockByHash',
  'eth_getLogs',
]);
const RPC_PROXY_MAX_BODY = 64 * 1024;
const RPC_PROXY_MAX_BATCH = 20;

function rpcProxyError(status: number, message: string): Response {
  return new Response(
    JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message } }),
    {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    },
  );
}

/** Proxies one /rpc/<slug> request, or answers why it was refused. */
export async function proxyRpc(request: Request, url: URL, slug: string): Promise<Response> {
  const upstream = RPC_PROXY_UPSTREAMS[slug];
  if (!upstream) return rpcProxyError(404, 'unknown chain');
  if (request.method !== 'POST') return rpcProxyError(405, 'POST only');
  // Browsers always send Origin on a POST; requiring our own keeps other sites from using it.
  if (request.headers.get('origin') !== url.origin) return rpcProxyError(403, 'forbidden origin');
  const length = Number(request.headers.get('content-length') ?? '0');
  if (length > RPC_PROXY_MAX_BODY) return rpcProxyError(413, 'request too large');

  const body = await request.text();
  if (body.length > RPC_PROXY_MAX_BODY) return rpcProxyError(413, 'request too large');
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return rpcProxyError(400, 'invalid JSON');
  }
  const calls = Array.isArray(parsed) ? parsed : [parsed];
  if (calls.length === 0 || calls.length > RPC_PROXY_MAX_BATCH) {
    return rpcProxyError(400, 'batch size out of range');
  }
  for (const call of calls) {
    const method = (call as { method?: unknown } | null)?.method;
    if (typeof method !== 'string' || !RPC_PROXY_METHODS.has(method)) {
      return rpcProxyError(403, 'method not allowed');
    }
  }

  try {
    const res = await fetch(upstream, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    return new Response(res.body, {
      status: res.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch {
    return rpcProxyError(502, 'upstream unreachable');
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const startTime = performance.now();
    const url = new URL(request.url);
    const rayId = request.headers.get('cf-ray') || crypto.randomUUID();

    // One host for search engines: www serves the same site, so send it to the apex instead of
    // letting it publish a second copy with its own canonical URLs and sitemap.
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }

    // Block common scanner paths for dotfiles and admin panels (/.well-known/ stays public:
    // security.txt and similar standard files live there).
    if (
      (url.pathname.startsWith('/.') && !url.pathname.startsWith('/.well-known/')) ||
      url.pathname.startsWith('/wp-admin') ||
      url.pathname.startsWith('/phpmyadmin') ||
      url.pathname.startsWith('/server-status') ||
      url.pathname.startsWith('/server-info')
    ) {
      return new Response('Not Found', { status: 404 });
    }

    const rpcProxy = /^\/rpc\/([a-z0-9-]+)$/.exec(url.pathname);
    if (rpcProxy) return proxyRpc(request, url, rpcProxy[1]!);

    const legal = legalRedirect(url.pathname, env);
    if (legal) return legal;

    // Maintenance state for the app banner; never cached so a dashboard change applies at once.
    const mode = maintenanceMode(env);
    if (url.pathname === '/site-status.json') {
      return new Response(
        JSON.stringify({
          maintenance: mode,
          message: mode === 'off' ? '' : (env.MAINTENANCE_MESSAGE ?? '').trim(),
        }),
        { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } },
      );
    }

    // Full maintenance (503 page) and coming soon (pre-launch page): every page is gated, except for
    // holders of the bypass token. The API proxy below stays reachable for integrations and the team.
    const isApiPath =
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/dex/') ||
      url.pathname === '/health';
    const gateOpen =
      mode === 'soon' ? SOON_PUBLIC_PATHS.has(url.pathname) : url.pathname === '/favicon.svg';
    if ((mode === 'full' || mode === 'soon') && !isApiPath && !gateOpen) {
      const token = env.MAINTENANCE_BYPASS_TOKEN?.trim();
      if (token && url.searchParams.get(BYPASS_COOKIE) === token) {
        url.searchParams.delete(BYPASS_COOKIE);
        return new Response(null, {
          status: 302,
          headers: {
            Location: url.pathname + url.search,
            'Set-Cookie': `${BYPASS_COOKIE}=${token}; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=Lax`,
            'Cache-Control': 'no-store',
          },
        });
      }
      if (!token || !hasBypassCookie(request, token)) {
        return mode === 'soon'
          ? comingSoonPage(env.MAINTENANCE_MESSAGE?.trim() || DEFAULT_COMING_SOON_MESSAGE, env)
          : maintenancePage(env.MAINTENANCE_MESSAGE?.trim() || DEFAULT_MAINTENANCE_MESSAGE);
      }
    }

    // Proxy API, DEX Screener, and health check endpoints directly to the VPS backend
    if (
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/dex/') ||
      url.pathname.startsWith('/api/v1/') ||
      url.pathname === '/health'
    ) {
      const backendBase = env.BACKEND_API_URL || 'https://api.goton.cloud';
      const targetUrl = new URL(url.pathname + url.search, backendBase);
      const forwardHeaders = new Headers(request.headers);
      forwardHeaders.set('x-forwarded-host', url.host);
      forwardHeaders.set('x-forwarded-proto', url.protocol.replace(':', ''));
      const rawClientIp = request.headers.get('cf-connecting-ip') ?? '';
      if (rawClientIp) {
        forwardHeaders.set('x-real-ip', rawClientIp);
        forwardHeaders.set('cf-connecting-ip', rawClientIp);
      }

      try {
        return await fetch(targetUrl.toString(), {
          method: request.method,
          headers: forwardHeaders,
          body: request.body,
          redirect: 'follow',
        });
      } catch (err) {
        return new Response(
          JSON.stringify({
            success: false,
            error: {
              code: 'GATEWAY_ERROR',
              message: 'VPS Backend service unreachable: ' + (err as Error).message,
            },
            timestamp: Date.now(),
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json' },
          },
        );
      }
    }

    if (url.pathname === '/sitemap.xml' && request.method === 'GET') {
      const sitemap = await dynamicSitemap(url.origin, env);
      if (sitemap) return sitemap;
    }

    // The router sends /trade to /launchpad in the browser; redirect on the server too, so
    // crawlers see a redirect instead of a page that changes its URL after rendering.
    const route = appRoute(url.pathname);
    if (route.kind === 'redirect' && (request.method === 'GET' || request.method === 'HEAD')) {
      return Response.redirect(`${url.origin}${route.to}${url.search}`, 301);
    }

    let response = await env.ASSETS.fetch(request);
    // The SPA ships one title, description and canonical for every URL; write the page's own.
    if (
      request.method === 'GET' &&
      response.status === 200 &&
      (response.headers.get('content-type') ?? '').includes('text/html')
    ) {
      response = await withPageMeta(response, url, env);
    }
    const durationMs = Math.round((performance.now() - startTime) * 100) / 100;

    // Hash the IP before logging; do not store raw PII (fix MED-04).
    const rawIp = request.headers.get('cf-connecting-ip') ?? '';
    const hashedIp = await hashIp(rawIp);

    // Structured JSON log for Cloudflare Workers Logpush / Observability.
    console.info(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        service: 'proto-edge-worker',
        rayId,
        method: request.method,
        path: url.pathname,
        status: response.status,
        durationMs,
        clientIpHash: hashedIp,
      }),
    );

    const newHeaders = new Headers(response.headers);

    // Security headers
    newHeaders.set('X-Content-Type-Options', 'nosniff');
    const miniAppEntry = url.pathname.replace(/\/+$/, '') === TELEGRAM_MINI_APP_PATH;
    // X-Frame-Options has no allowlist; the mini app entry relies on CSP frame-ancestors alone.
    if (miniAppEntry) newHeaders.delete('X-Frame-Options');
    else newHeaders.set('X-Frame-Options', 'DENY');
    newHeaders.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    newHeaders.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    newHeaders.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    newHeaders.set('x-request-id', rayId);
    // Hashed build files never change; HTML must always be revalidated so deploys show up at once.
    if (url.pathname.startsWith('/assets/')) {
      newHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else if ((newHeaders.get('content-type') ?? '').includes('text/html')) {
      newHeaders.set('Cache-Control', 'no-cache');
    }
    if (env.NOINDEX === 'true') newHeaders.set('X-Robots-Tag', 'noindex, nofollow');
    // Files for crawlers and agents, not pages: keep them out of search results.
    else if (NOT_SEARCH_PAGES.has(url.pathname)) newHeaders.set('X-Robots-Tag', 'noindex');
    // Content-Security-Policy: use Report-Only mode in staging (CSP_REPORT_ONLY=true)
    // to catch violations before enforcing. Switch to enforcing in production.
    const cspValue = buildCsp(env.CSP_REPORT_URI, miniAppEntry ? TELEGRAM_WEB_ORIGIN : undefined);
    const cspHeader =
      env.CSP_REPORT_ONLY === 'true'
        ? 'Content-Security-Policy-Report-Only'
        : 'Content-Security-Policy';
    newHeaders.set(cspHeader, cspValue);

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: newHeaders,
    });
  },
};

// ---------------------------------------------------------------------------
// SEO: per-page meta and a sitemap with token pages (see seo.ts)
// ---------------------------------------------------------------------------

const ARC_USDC = '0x3600000000000000000000000000000000000000';
const SEO_FETCH_TIMEOUT_MS = 1_500;

/** GET from the API with the SEO timeout. `status` is 0 when the request failed or timed out. */
async function backendGet<T>(env: Env, path: string): Promise<{ status: number; data: T | null }> {
  const base = env.BACKEND_API_URL || 'https://api.goton.cloud';
  try {
    const res = await fetch(new URL(path, base).toString(), {
      signal: AbortSignal.timeout(SEO_FETCH_TIMEOUT_MS),
      headers: { accept: 'application/json' },
    });
    if (!res.ok) return { status: res.status, data: null };
    const body = (await res.json()) as { success?: boolean; data?: T };
    return { status: res.status, data: body?.success ? (body.data ?? null) : null };
  } catch {
    return { status: 0, data: null };
  }
}

async function backendJson<T>(env: Env, path: string): Promise<T | null> {
  return (await backendGet<T>(env, path)).data;
}

interface ApiToken {
  address: string;
  name: string;
  symbol: string;
  description?: string;
  logo?: string;
  createdAt?: number;
  pairedToken?: string;
  chainId?: number;
  isGraduated?: boolean;
  deployer?: string;
  socials?: Record<string, string>;
}

interface ApiMarketData {
  marketCapUsd?: number;
  priceUsd?: number;
  volume24hUsd?: number;
  isGraduated?: boolean;
}

function toSeoToken(token: ApiToken, market?: ApiMarketData): SeoToken {
  return {
    address: token.address,
    name: token.name,
    symbol: token.symbol,
    description: token.description,
    logo: token.logo,
    createdAt: token.createdAt,
    marketCapUsd: market?.marketCapUsd,
    priceUsd: market?.priceUsd,
    volume24hUsd: market?.volume24hUsd,
    isGraduated: market?.isGraduated ?? token.isGraduated,
    deployer: token.deployer,
    socials: token.socials,
    // Tokens indexed before chainId was stored fall back to the quote: Arc's USDC, else Robinhood.
    chainName: seoChainName(
      token.chainId ?? ((token.pairedToken ?? '').toLowerCase() === ARC_USDC ? 5042 : 4663),
    ),
  };
}

/** index.html with the page's own meta; the original response when anything fails. */
export async function withPageMeta(response: Response, url: URL, env: Env): Promise<Response> {
  try {
    const html = await response.clone().text();
    const route = appRoute(url.pathname);
    // A URL no route matches, a malformed token address, or a token, post or profile the API does
    // not know is a real 404 (the app shows its not-found view in the same HTML). An API outage keeps 200.
    let notFound = route.kind === 'not-found';
    let token: SeoToken | null = null;
    let pnl: PnlShare | null = null;
    let inviter: { address: string; name: string } | null = null;
    let profileUser: { address: string; name: string } | null = null;
    let listed: ListedToken[] = [];
    if (route.kind === 'token') {
      const { status, data } = await backendGet<{ token: ApiToken; marketData?: ApiMarketData }>(
        env,
        `/api/tokens/${route.address}`,
      );
      if (status === 404) notFound = true;
      else if (data?.token) token = toSeoToken(data.token, data.marketData);
    } else if (route.kind === 'pnl') {
      const { status, data } = await backendGet<PnlShare>(
        env,
        `/api/pnl/${route.wallet}/${route.token}`,
      );
      if (status === 404) notFound = true;
      pnl = data;
    } else if (route.kind === 'post') {
      const { status } = await backendGet(env, `/api/callouts/${route.id}`);
      if (status === 404) notFound = true;
    } else if (route.kind === 'user') {
      const { status, data } = await backendGet<{
        address: string;
        handle?: string | null;
        identity?: { name?: string };
      }>(env, `/api/users/${route.identifier}`);
      if (status === 404) notFound = true;
      else if (data?.address) {
        profileUser = {
          address: data.address,
          name: data.handle || data.identity?.name || route.identifier,
        };
      }
    } else if (canonicalPath(url.pathname) === '/' && url.searchParams.get('ref')) {
      // An invite link: preview the inviter's invite card instead of the generic artwork.
      const ref = url.searchParams.get('ref')!.trim();
      if (/^[a-zA-Z0-9_.@-]{1,64}$/.test(ref)) {
        const { data } = await backendGet<{
          address: string;
          handle?: string | null;
          identity?: { name?: string };
        }>(env, `/api/users/${encodeURIComponent(ref.replace(/^@/, ''))}`);
        if (data?.address) {
          inviter = {
            address: data.address,
            name: data.handle || data.identity?.name || 'a friend',
          };
        }
      }
    } else if (canonicalPath(url.pathname) === '/launchpad') {
      // Links to the latest launches, so crawlers find token pages from the home page too.
      const page = await backendJson<Array<{ token: ApiToken }>>(env, '/api/tokens?limit=30');
      listed = (page ?? []).map(({ token: t }) => ({
        address: t.address,
        name: t.name,
        symbol: t.symbol,
      }));
    }
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    if (notFound) {
      const out = html.replace(/<\/head>/i, '<meta name="robots" content="noindex" />\n</head>');
      return new Response(out, { status: 404, statusText: 'Not Found', headers });
    }
    const meta = pnl
      ? pnlPageMeta(url.origin, url.pathname, pnl)
      : inviter
        ? invitePageMeta(url.origin, url.pathname, inviter)
        : profileUser
          ? profilePageMeta(url.origin, url.pathname, profileUser)
          : pageMeta(url.origin, url.pathname, token);
    const docsUrl = env.DOCS_URL || 'https://docs.goton.fun';
    const content = pageContent(url.origin, docsUrl, url.pathname, meta, token, listed);
    const out = applyContent(applyMeta(html, meta), content);
    return new Response(out, { status: response.status, statusText: response.statusText, headers });
  } catch {
    return response;
  }
}

/** Sitemap with every token page, or null to fall back to the static sitemap.xml. */
export async function dynamicSitemap(origin: string, env: Env): Promise<Response | null> {
  const tokens: SeoToken[] = [];
  for (let offset = 0; offset < 1_000; offset += 100) {
    const page = await backendJson<Array<{ token: ApiToken; marketData?: ApiMarketData }>>(
      env,
      `/api/tokens?limit=100&offset=${offset}`,
    );
    if (!page) {
      if (offset === 0) return null;
      break;
    }
    tokens.push(...page.map((item) => toSeoToken(item.token, item.marketData)));
    if (page.length < 100) break;
  }
  return new Response(buildSitemap(origin, tokens), {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=3600',
      // Search engines still read the sitemap; this only keeps the file out of results.
      'x-robots-tag': 'noindex',
    },
  });
}
