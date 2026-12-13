// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

const TOKEN = '0x9a71AE5c0068A258d0e38E10736a69e16Eb07d86';
const theme = (bg: string) => encodeURIComponent(JSON.stringify({ bg_color: bg }));

async function freshModule() {
  vi.resetModules();
  return import('../src/lib/telegram-mini-app');
}

function makeRouter() {
  const page = { template: '<div />' };
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'landing', component: page },
      { path: '/launchpad', name: 'explore', component: page },
      { path: '/launchpad/create', name: 'create', component: page },
      { path: '/token/:address', name: 'trade', component: page },
      { path: '/tg', redirect: '/launchpad' },
    ],
  });
}

describe('Telegram Mini App launch parameters', () => {
  it('reads the platform, theme and start parameter from the hash', async () => {
    const { parseLaunch } = await freshModule();
    expect(
      parseLaunch(
        `#tgWebAppData=x&tgWebAppPlatform=ios&tgWebAppThemeParams=${theme('#17212b')}&tgWebAppStartParam=${TOKEN}`,
      ),
    ).toEqual({ platform: 'ios', colorScheme: 'dark', startParam: TOKEN });
    expect(parseLaunch(`#tgWebAppPlatform=web&tgWebAppThemeParams=${theme('#ffffff')}`)).toEqual({
      platform: 'web',
      colorScheme: 'light',
      startParam: null,
    });
  });

  it('is null outside Telegram and survives a broken theme', async () => {
    const { parseLaunch } = await freshModule();
    expect(parseLaunch('')).toBeNull();
    expect(parseLaunch('#section-2')).toBeNull();
    expect(
      parseLaunch('#tgWebAppPlatform=android&tgWebAppThemeParams=%7Bbroken')?.colorScheme,
    ).toBe(null);
  });

  it('opens a token only for a token address start parameter', async () => {
    const { startRoute } = await freshModule();
    expect(startRoute(TOKEN)).toBe(`/token/${TOKEN}`);
    expect(startRoute('../admin')).toBeNull();
    expect(startRoute(null)).toBeNull();
  });
});

describe('Telegram Mini App in the app', () => {
  const posted: Array<{ type: string; data: unknown }> = [];

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    posted.length = 0;
    (window as unknown as { TelegramWebviewProxy?: object }).TelegramWebviewProxy = {
      postEvent: (type: string, data: string) => posted.push({ type, data: JSON.parse(data) }),
    };
  });

  it('remembers the launch for the session and follows the Telegram theme', async () => {
    window.location.hash = `#tgWebAppPlatform=ios&tgWebAppThemeParams=${theme('#ffffff')}`;
    let mod = await freshModule();
    expect(mod.detectMiniApp()?.platform).toBe('ios');
    expect(mod.isMiniApp.value).toBe(true);
    expect(localStorage.getItem('proto-color-theme')).toBe('light');

    window.location.hash = '';
    mod = await freshModule();
    expect(mod.detectMiniApp()?.platform).toBe('ios');
  });

  it('stays off in a normal browser', async () => {
    window.location.hash = '';
    const mod = await freshModule();
    expect(mod.detectMiniApp()).toBeNull();
    expect(mod.isMiniApp.value).toBe(false);
  });

  it('lands on the token list, opens a start token, and sends launches to the website', async () => {
    window.location.hash = `#tgWebAppPlatform=android&tgWebAppStartParam=${TOKEN}`;
    const mod = await freshModule();
    mod.detectMiniApp();
    const router = makeRouter();
    mod.installMiniApp(router);
    expect(posted.map((p) => p.type)).toEqual(['web_app_ready', 'web_app_expand']);

    await router.push(`/tg#tgWebAppPlatform=android&tgWebAppStartParam=${TOKEN}`);
    expect(router.currentRoute.value.fullPath).toBe(`/token/${TOKEN}`);

    await router.push('/#tgWebAppPlatform=android');
    expect(router.currentRoute.value.fullPath).toBe('/launchpad');

    await router.push('/launchpad/create');
    expect(router.currentRoute.value.path).toBe('/launchpad');
    expect(posted).toContainEqual({
      type: 'web_app_open_link',
      data: { url: `${window.location.origin}/launchpad/create` },
    });
  });

  it('opens outside links outside the webview, t.me links inside Telegram', async () => {
    window.location.hash = '#tgWebAppPlatform=ios';
    const mod = await freshModule();
    mod.detectMiniApp();
    mod.installMiniApp(makeRouter());

    const click = (href: string) => {
      const a = document.createElement('a');
      a.href = href;
      document.body.appendChild(a);
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
      a.dispatchEvent(event);
      a.remove();
      return event.defaultPrevented;
    };
    expect(click('https://x.com/gotonfun')).toBe(true);
    expect(posted.at(-1)).toEqual({
      type: 'web_app_open_link',
      data: { url: 'https://x.com/gotonfun' },
    });
    expect(click('https://t.me/gotonlabscommunity')).toBe(true);
    expect(posted.at(-1)).toEqual({
      type: 'web_app_open_tg_link',
      data: { path_full: '/gotonlabscommunity' },
    });
    expect(click(`${window.location.origin}/launchpad`)).toBe(false);
  });
});
