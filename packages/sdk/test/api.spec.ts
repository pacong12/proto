import { describe, expect, it, vi } from 'vitest';
import { GotonApi, GotonApiError } from '../src/api';
import { arc } from '../src/chains';

const TOKEN = '0x1111111111111111111111111111111111111111';

function mockFetch(status: number, body: unknown) {
  return vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));
}

describe('GotonApi', () => {
  it('unwraps the envelope and builds the query string', async () => {
    const fetch = mockFetch(200, { success: true, data: [{ token: { address: TOKEN } }] });
    const api = new GotonApi({ fetch: fetch as unknown as typeof globalThis.fetch });

    const tokens = await api.listTokens({ limit: 5, deployer: TOKEN });

    expect(tokens).toEqual([{ token: { address: TOKEN } }]);
    expect(fetch.mock.calls[0][0]).toBe(
      `https://api.goton.cloud/api/tokens?limit=5&deployer=${TOKEN}`,
    );
  });

  it('throws GotonApiError with the API error code', async () => {
    const fetch = mockFetch(404, {
      success: false,
      data: null,
      error: { code: 'TOKEN_NOT_FOUND', message: 'No token found' },
    });
    const api = new GotonApi({ fetch: fetch as unknown as typeof globalThis.fetch });

    const error = await api.getToken(TOKEN).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(GotonApiError);
    expect(error).toMatchObject({ code: 'TOKEN_NOT_FOUND', status: 404 });
  });

  it('reads DEX Screener adapter endpoints without an envelope', async () => {
    const block = { block: { blockNumber: 10, blockTimestamp: 20 } };
    const fetch = mockFetch(200, block);
    const api = new GotonApi({
      baseUrl: 'https://example.test/',
      fetch: fetch as unknown as typeof globalThis.fetch,
    });

    expect(await api.getLatestBlock(arc)).toEqual(block);
    expect(fetch.mock.calls[0][0]).toBe('https://example.test/dex/latest-block?chain=arc');
  });

  it('requires an owner or a token for orders', () => {
    const api = new GotonApi({ fetch: mockFetch(200, {}) as unknown as typeof globalThis.fetch });
    expect(() => api.getOrders({})).toThrow(/owner or a token/);
  });
});
