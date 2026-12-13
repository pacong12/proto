import { describe, expect, it } from 'vitest';
import { HttpRequestError, RpcRequestError, TimeoutError, type PublicClient } from 'viem';
import { ROBINHOOD_CHAIN } from '@goton/shared-types';
import { EventPollerService } from '../src/modules/indexer/infrastructure/event-poller.service';
import { MAX_RANGE_ATTEMPTS } from '../src/modules/indexer/infrastructure/indexer-events';
import { SqliteTokenRepository } from '../src/app/storage/sqlite-token.repository';
import { isRateLimited, isTransientRpcError } from '../src/core/rpc';

/** What viem throws for an HTTP 429: a status, no code, and no "too many requests" text. */
const http429 = () =>
  new HttpRequestError({ url: 'https://rpc.example', status: 429, details: '"rate"' });
const timeout = () => new TimeoutError({ body: {}, url: 'https://rpc.example' });
/** A JSON-RPC error answer about the request itself: retrying the same range cannot help. */
const badRange = () =>
  new RpcRequestError({
    body: {},
    url: 'https://rpc.example',
    error: { code: -32000, message: 'bad log' },
  });

function pollerWith(getLogs: () => Promise<never>) {
  const repo = new SqliteTokenRepository(':memory:');
  const fail = async () => getLogs();
  const client = {
    getBlockNumber: async () => 1_100n,
    getLogs: fail,
    getBlock: async () => ({ timestamp: 1n }),
    readContract: fail,
    multicall: fail,
  } as unknown as PublicClient;
  const poller = new EventPollerService(
    client,
    repo,
    {} as never,
    {} as never,
    { getQuoteAssetPriceUsd: async () => 2400 } as never,
    ROBINHOOD_CHAIN,
  );
  Object.assign(poller, { sleep: async () => undefined });
  return { poller, repo };
}

describe('RPC rate limits', () => {
  it('treats timeouts, dropped connections and 5xx as transient, not a bad request', () => {
    expect(isTransientRpcError(timeout())).toBe(true);
    expect(isTransientRpcError(http429())).toBe(true);
    expect(
      isTransientRpcError(new HttpRequestError({ url: 'https://rpc.example', status: 503 })),
    ).toBe(true);
    expect(isTransientRpcError(new HttpRequestError({ url: 'https://rpc.example' }))).toBe(true);
    expect(isTransientRpcError(new Error('outer', { cause: new Error('fetch failed') }))).toBe(
      true,
    );
    expect(isTransientRpcError(badRange())).toBe(false);
    expect(
      isTransientRpcError(new HttpRequestError({ url: 'https://rpc.example', status: 400 })),
    ).toBe(false);
    expect(isTransientRpcError(new Error('execution reverted'))).toBe(false);
  });

  it('never skips a range while a rate-limited RPC mixes 429s and timeouts (2026-12-13)', async () => {
    let n = 0;
    const { poller, repo } = pollerWith(async () => {
      throw ++n % 3 === 0 ? timeout() : http429();
    });
    await repo.setLastIndexedBlock!(ROBINHOOD_CHAIN.name, 1_000n);
    for (let i = 0; i < MAX_RANGE_ATTEMPTS * 3; i++) await poller.pollEvents();
    expect(await repo.getLastIndexedBlock!(ROBINHOOD_CHAIN.name)).toBe(1_000n);
  });

  it('still skips a range that keeps failing on its own', async () => {
    const { poller, repo } = pollerWith(async () => {
      throw badRange();
    });
    await repo.setLastIndexedBlock!(ROBINHOOD_CHAIN.name, 1_000n);
    for (let i = 0; i < MAX_RANGE_ATTEMPTS; i++) await poller.pollEvents();
    expect(await repo.getLastIndexedBlock!(ROBINHOOD_CHAIN.name)).toBeGreaterThan(1_000n);
  });

  it("recognises viem's HTTP 429, also wrapped in a cause", () => {
    expect(isRateLimited(http429())).toBe(true);
    expect(isRateLimited(new Error('outer', { cause: http429() }))).toBe(true);
    expect(isRateLimited({ code: -32005, message: 'limit' })).toBe(true);
    expect(isRateLimited(new Error('execution reverted'))).toBe(false);
  });

  it('never skips a block range while the RPC answers 429', async () => {
    const repo = new SqliteTokenRepository(':memory:');
    await repo.setLastIndexedBlock!(ROBINHOOD_CHAIN.name, 1_000n);
    const client = {
      getBlockNumber: async () => 1_100n,
      getLogs: async () => {
        throw http429();
      },
      getBlock: async () => ({ timestamp: 1n }),
      readContract: async () => {
        throw http429();
      },
      multicall: async () => {
        throw http429();
      },
    } as unknown as PublicClient;
    const poller = new EventPollerService(
      client,
      repo,
      {} as never,
      {} as never,
      { getQuoteAssetPriceUsd: async () => 2400 } as never,
      ROBINHOOD_CHAIN,
    );
    Object.assign(poller, { sleep: async () => undefined });

    for (let i = 0; i < MAX_RANGE_ATTEMPTS + 2; i++) await poller.pollEvents();

    expect(poller.lastPollFailed).toBe(true);
    expect(await repo.getLastIndexedBlock!(ROBINHOOD_CHAIN.name)).toBe(1_000n);
  });
});
