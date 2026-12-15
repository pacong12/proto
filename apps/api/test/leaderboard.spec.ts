import { afterAll, describe, expect, it } from 'vitest';
import { ARC_NETWORK, type LaunchedTokenEntity } from '@goton/shared-types';
import { SqliteTokenRepository } from '../src/app/storage/sqlite-token.repository';
import { LeaderboardService } from '../src/modules/leaderboard';
import { server } from '../src/server';

const hex = (bytes: number) =>
  `0x${Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')}` as `0x${string}`;
const DAY = 24 * 60 * 60 * 1000;

describe('LeaderboardService', () => {
  const repo = new SqliteTokenRepository(':memory:');
  afterAll(() => repo.close());
  const now = Date.now();
  const ALICE = '0x00000000000000000000000000000000000000a1';
  const BOB = '0x00000000000000000000000000000000000000b2';
  const TEAM = '0x00000000000000000000000000000000000000c3';
  const FRIEND = '0x00000000000000000000000000000000000000d4';
  const LURKER = '0x00000000000000000000000000000000000000e5';

  const token = (deployer: string, createdAt: number) => {
    const address = hex(20);
    void repo.save({
      address,
      name: 'T',
      symbol: 'T',
      decimals: 18,
      totalSupply: '1',
      logo: '',
      description: '',
      socials: {},
      deployer,
      pairedToken: ARC_NETWORK.contracts.weth,
      poolAddress: hex(32),
      isGraduated: false,
      isToken0: false,
      poolFee: 10000,
      positionId: 0n,
      restrictionsEndBlock: 0n,
      launchBlock: 1n,
      createdAt,
      initialBuyAmount: '0',
      version: 'v2',
    } as LaunchedTokenEntity);
    return address;
  };
  const trade = (tokenAddress: `0x${string}`, trader: string, usd: number, timestamp: number) =>
    repo.saveTrade({
      id: hex(32),
      tokenAddress,
      poolAddress: hex(32),
      trader: trader as `0x${string}`,
      isBuy: true,
      tokenAmount: String(usd),
      wethAmount: '1',
      priceUsd: 1,
      blockNumber: 1n,
      transactionHash: hex(32),
      timestamp,
    });

  it('ranks traders, creators and referrers in the period and leaves team wallets out', async () => {
    const aliceToken = token(ALICE, now - 20 * DAY);
    const teamToken = token(TEAM, now - DAY);
    await trade(aliceToken, BOB, 300, now - DAY);
    await trade(aliceToken, TEAM, 900, now - DAY);
    await trade(teamToken, BOB, 100, now - DAY);
    await trade(aliceToken, BOB, 5000, now - 10 * DAY); // outside 7 days
    await repo.recordReferral!(FRIEND, ALICE, now - 2 * DAY);
    await repo.recordReferral!(LURKER, ALICE, now - 2 * DAY); // never traded: not counted
    await trade(aliceToken, FRIEND, 6, now - DAY);

    const board = await new LeaderboardService(repo.leaderboard, new Set([TEAM]), () => now).get(
      '7d',
    );
    expect(board.traders[0]).toMatchObject({ wallet: BOB, value: 400, count: 2 });
    expect(board.traders.some((t) => t.wallet === TEAM)).toBe(false);
    expect(board.creators[0]).toMatchObject({ wallet: ALICE });
    expect(board.creators.some((c) => c.wallet === TEAM)).toBe(false);
    expect(board.referrers).toEqual([{ wallet: ALICE, value: 1, count: 1 }]);

    const month = await new LeaderboardService(repo.leaderboard, new Set(), () => now).get('30d');
    expect(month.traders[0]).toMatchObject({ wallet: BOB, value: 5400 });
  });
});

describe('GET /api/leaderboard', () => {
  it('returns the three lists for 7d by default', async () => {
    const res = await server.fetch(new Request('http://localhost:3001/api/leaderboard'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.period).toBe('7d');
    expect(Array.isArray(body.data.traders)).toBe(true);
    expect(Array.isArray(body.data.creators)).toBe(true);
    expect(Array.isArray(body.data.referrers)).toBe(true);
  });
});
