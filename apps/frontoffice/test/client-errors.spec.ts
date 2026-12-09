import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('client error reporting', () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('PROD', true);
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('ignores wallet rejections, extensions and network drops', async () => {
    const { shouldReport } = await import('../src/lib/client-errors');
    expect(shouldReport('User rejected the request.')).toBe(false);
    expect(shouldReport('boom', 'at chrome-extension://abc/inject.js:1:1')).toBe(false);
    expect(shouldReport('TypeError: Failed to fetch')).toBe(false);
    expect(shouldReport('ResizeObserver loop completed with undelivered notifications.')).toBe(
      false,
    );
    expect(shouldReport('Cannot read properties of undefined')).toBe(true);
  });

  it('sends only source, message, stack and pathname, once per message', async () => {
    const { reportClientError } = await import('../src/lib/client-errors');
    const err = new TypeError('Cannot read properties of undefined');
    reportClientError('vue', err);
    reportClientError('vue', err);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/client-errors$/);
    const body = JSON.parse(String(init.body));
    expect(Object.keys(body).sort()).toEqual(['message', 'path', 'source', 'stack']);
    expect(body).toMatchObject({ source: 'vue', message: 'Cannot read properties of undefined' });
  });

  it('stops after ten reports in one page load', async () => {
    const { reportClientError } = await import('../src/lib/client-errors');
    for (let i = 0; i < 15; i++) reportClientError('window', new Error(`bug ${i}`));
    expect(fetchMock).toHaveBeenCalledTimes(10);
  });

  it('sends nothing outside a production build', async () => {
    vi.stubEnv('PROD', false);
    const { reportClientError } = await import('../src/lib/client-errors');
    reportClientError('promise', new Error('dev only'));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
