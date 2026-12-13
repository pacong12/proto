import { ref } from 'vue';
import type { Router } from 'vue-router';

/**
 * goton as a Telegram Mini App: the same app, opened from the bot's menu button at /tg.
 *
 * This talks to Telegram through its documented event bridge instead of loading
 * telegram.org/js/telegram-web-app.js, so no third-party script runs on a page that signs
 * transactions. The app does not use Telegram's initData: the wallet session is the only login.
 *
 * Bridge (https://core.telegram.org/api/web-events):
 *   out: TelegramWebviewProxy.postEvent (mobile and desktop apps), or postMessage to the parent
 *        frame on Telegram Web;
 *   in:  window.Telegram.WebView.receiveEvent (apps), or a message from the parent frame (Web).
 */

const STORAGE_KEY = 'goton:tg-mini-app';
const TELEGRAM_WEB_ORIGIN = 'https://web.telegram.org';
const THEME_STORAGE_KEY = 'proto-color-theme';

export interface MiniAppLaunch {
  platform: string;
  /** From the theme Telegram passes; null when it passed none. */
  colorScheme: 'light' | 'dark' | null;
  /** `startapp` parameter of a t.me/<bot>/<app>?startapp=... link. */
  startParam: string | null;
}

interface TelegramWindow {
  TelegramWebviewProxy?: { postEvent(type: string, data: string): void };
  Telegram?: { WebView?: { receiveEvent?: (type: string, data: unknown) => void } };
}

/** True once the app was opened inside Telegram, for this tab's session. */
export const isMiniApp = ref(false);

let launch: MiniAppLaunch | null = null;
const listeners = new Map<string, Set<(data: unknown) => void>>();

/** Dark or light from Telegram's background colour, the way Telegram's own SDK decides it. */
export function colorSchemeFor(bgColor: string | undefined): 'light' | 'dark' | null {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(bgColor ?? '');
  if (!m) return null;
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16));
  return Math.sqrt(0.299 * r * r + 0.587 * g * g + 0.114 * b * b) < 120 ? 'dark' : 'light';
}

/** Reads Telegram's launch parameters from the URL hash; null outside Telegram. */
export function parseLaunch(hash: string): MiniAppLaunch | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const platform = params.get('tgWebAppPlatform');
  if (!platform && !params.has('tgWebAppData')) return null;
  let bg: string | undefined;
  try {
    bg = (JSON.parse(params.get('tgWebAppThemeParams') ?? '{}') as { bg_color?: string }).bg_color;
  } catch {
    bg = undefined;
  }
  return {
    platform: platform ?? 'unknown',
    colorScheme: colorSchemeFor(bg),
    startParam: params.get('tgWebAppStartParam'),
  };
}

/** Where a `startapp` parameter leads: a token address opens that token. */
export function startRoute(startParam: string | null): string | null {
  return startParam && /^0x[a-fA-F0-9]{40}$/.test(startParam) ? `/token/${startParam}` : null;
}

function postEvent(type: string, data: object = {}): void {
  const w = window as unknown as TelegramWindow;
  if (w.TelegramWebviewProxy) {
    w.TelegramWebviewProxy.postEvent(type, JSON.stringify(data));
  } else if (window.parent !== window) {
    window.parent.postMessage(
      JSON.stringify({ eventType: type, eventData: data }),
      TELEGRAM_WEB_ORIGIN,
    );
  }
}

function on(type: string, fn: (data: unknown) => void): void {
  const set = listeners.get(type) ?? new Set();
  set.add(fn);
  listeners.set(type, set);
}

function dispatch(type: string, data: unknown): void {
  listeners.get(type)?.forEach((fn) => fn(data));
}

/** Opens a link outside Telegram's webview: t.me links in Telegram, others in the browser. */
export function openExternal(url: string): void {
  const target = new URL(url, window.location.href);
  if (target.hostname === 't.me') {
    postEvent('web_app_open_tg_link', { path_full: target.pathname + target.search });
  } else {
    postEvent('web_app_open_link', { url: target.href });
  }
}

/**
 * Detects a Telegram launch. Call before the router starts: the hash Telegram passes is gone after
 * the first redirect, so the result is kept in sessionStorage for reloads within the session.
 */
export function detectMiniApp(): MiniAppLaunch | null {
  launch = parseLaunch(window.location.hash);
  try {
    if (launch) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(launch));
    else launch = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as MiniAppLaunch;
  } catch {
    // Storage blocked: the mini app still works for this page load.
  }
  isMiniApp.value = launch !== null;
  if (launch?.colorScheme) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, launch.colorScheme);
    } catch {
      // The theme toggle falls back to its default.
    }
  }
  return launch;
}

/**
 * Wires the app to Telegram: tells it the app is ready, fills the screen, shows Telegram's back
 * button when there is a page to go back to, opens outside links outside the webview, and keeps
 * token launches on the website (a mini app here is for browsing and trading).
 */
export function installMiniApp(router: Router): void {
  if (!launch) return;
  const w = window as unknown as TelegramWindow;
  w.Telegram = w.Telegram ?? {};
  w.Telegram.WebView = w.Telegram.WebView ?? {};
  w.Telegram.WebView.receiveEvent = dispatch;
  window.addEventListener('message', (event) => {
    if (event.origin !== TELEGRAM_WEB_ORIGIN || typeof event.data !== 'string') return;
    try {
      const msg = JSON.parse(event.data) as { eventType?: string; eventData?: unknown };
      if (msg.eventType) dispatch(msg.eventType, msg.eventData);
    } catch {
      // Not a Telegram event.
    }
  });

  on('back_button_pressed', () => router.back());
  on('theme_changed', (data) => {
    const scheme = colorSchemeFor(
      (data as { theme_params?: { bg_color?: string } })?.theme_params?.bg_color,
    );
    if (scheme) document.documentElement.classList.toggle('dark', scheme === 'dark');
  });

  const start = startRoute(launch.startParam);
  let startUsed = false;
  router.beforeEach((to) => {
    // Read once and kept in sessionStorage: keep the launch parameters out of the URL and shared links.
    if (to.hash.includes('tgWebApp'))
      return { path: to.path, query: to.query, hash: '', replace: true };
    if (start && !startUsed) {
      startUsed = true;
      if (to.path !== start) return start;
    }
    if (to.name === 'landing') return '/launchpad';
    if (to.name === 'create') {
      openExternal(`${window.location.origin}/launchpad/create`);
      // Opened straight at /launchpad/create: land on the token list; otherwise stay where it was.
      return router.currentRoute.value.matched.length ? false : '/launchpad';
    }
    return true;
  });
  router.afterEach(() => {
    postEvent('web_app_setup_back_button', { is_visible: Boolean(window.history.state?.back) });
  });

  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const anchor = (event.target as Element | null)?.closest?.(
        'a[href]',
      ) as HTMLAnchorElement | null;
      if (!anchor) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin === window.location.origin || !/^https?:$/.test(url.protocol)) return;
      event.preventDefault();
      openExternal(url.href);
    },
    true,
  );

  postEvent('web_app_ready');
  postEvent('web_app_expand');
}
