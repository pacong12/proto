import { afterAll, describe, expect, it } from 'vitest';
import { ARC_NETWORK, ROBINHOOD_CHAIN, type LaunchedTokenEntity } from '@goton/shared-types';
import { SqliteTokenRepository } from '../src/app/storage/sqlite-token.repository';
import {
  computeReferralRewards,
  isCurveTrade,
  parseWalletList,
  ReferralRewardsService,
  REWARD_WINDOW_MS,
  type RewardTradeRow,
} from '../src/modules/referrals';
import { server } from '../src/server';

const hex = (bytes: number) =>
  `0x${Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')}` as `0x${string}`;

const REFERRER = '0x00000000000000000000000000000000000000a1';
const REFEREE = '0x00000000000000000000000000000000000000b2';
const TEAM = '0x00000000000000000000000000000000000000c3';
const CURVE = '0x00000000000000000000000000000000000000d4';
const DAY = 24 * 60 * 60 * 1000;
const T0 = 1_800_000_000_000;

const row = (over: Partial<RewardTradeRow> = {}): RewardTradeRow => ({
  source: 'trade',
  referee: REFEREE,
  referredAt: T0,
  tokenAddress: '0x00000000000000000000000000000000000000e5',
  poolAddress: CURVE,
  curveAddress: CURVE,
  trader: REFEREE,
  quoteAmount: '1',
  tokenAmount: '1000',
  priceUsd: 3,
  timestamp: T0 + DAY,
  chainId: ROBINHOOD_CHAIN.chainId,
  quoteSymbol: 'ETH',
  ...over,
});

const none = new Set<string>();
const referees = [{ referee: REFEREE, createdAt: T0 }];

describe('computeReferralRewards', () => {
  it('pays 10% of the 1% curve fee on a referee trade', () => {
    const r = computeReferralRewards(
      REFERRER,
      [row()],
      referees,
      { excluded: none, partners: none },
      T0 + DAY,
    );
    expect(r.rateBps).toBe(1_000);
    expect(r.chains).toHaveLength(1);
    expect(r.chains[0].protocolFees).toBeCloseTo(0.01); // 1% of 1 ETH
    expect(r.chains[0].reward).toBeCloseTo(0.001); // 10% of that
    expect(r.totalRewardUsd).toBeCloseTo(3); // 3000 USD trade -> 30 fee -> 3 reward
    expect(r.activeReferees).toBe(1);
  });

  it('uses 0.3% for pool trades and 20% for partners', () => {
    const pool = row({ poolAddress: hex(32) });
    expect(isCurveTrade(pool)).toBe(false);
    const r = computeReferralRewards(
      REFERRER,
      [pool],
      referees,
      { excluded: none, partners: new Set([REFERRER]) },
      T0 + DAY,
    );
    expect(r.partner).toBe(true);
    expect(r.chains[0].protocolFees).toBeCloseTo(0.003);
    expect(r.chains[0].reward).toBeCloseTo(0.0006);
  });

  it('skips trades outside the window, before the referral, by the referrer and by team wallets', () => {
    const rows = [
      row({ timestamp: T0 - 1 }),
      row({ timestamp: T0 + REWARD_WINDOW_MS }),
      row({ source: 'launch', trader: REFERRER }),
      row({ source: 'launch', trader: TEAM }),
    ];
    const r = computeReferralRewards(
      REFERRER,
      rows,
      referees,
      { excluded: new Set([TEAM]), partners: none },
      T0 + DAY,
    );
    expect(r.chains).toHaveLength(0);
    expect(r.totalRewardUsd).toBe(0);
  });

  it('pays nothing to an excluded referrer and counts a duplicate row once', () => {
    const blocked = computeReferralRewards(
      REFERRER,
      [row()],
      referees,
      { excluded: new Set([REFERRER]), partners: none },
      T0 + DAY,
    );
    expect(blocked.totalRewardUsd).toBe(0);
    expect(blocked.activeReferees).toBe(0);
    const twice = computeReferralRewards(
      REFERRER,
      [row(), row()],
      referees,
      { excluded: none, partners: none },
      T0 + DAY,
    );
    expect(twice.chains[0].trades).toBe(1);
  });

  it('parses wallet lists from env', () => {
    expect([
      ...parseWalletList(` ${REFERRER.toUpperCase().replace('0X', '0x')}, nope ,${TEAM}`),
    ]).toEqual([REFERRER, TEAM]);
  });
});

describe('ReferralRewardsService with SQLite', () => {
  const repo = new SqliteTokenRepository(':memory:');
  afterAll(() => repo.close());

  const saveToken = (address: `0x${string}`, deployer: string, createdAt: number) =>
    repo.save({
      address,
      name: 'T',
      symbol: 'T',
      decimals: 18,
      totalSupply: '1000000000000000000000000000',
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

  const saveTrade = (
    tokenAddress: `0x${string}`,
    trader: string,
    quote: string,
    timestamp: number,
  ) =>
    repo.saveTrade({
      id: hex(32),
      tokenAddress,
      poolAddress: hex(32),
      trader: trader as `0x${string}`,
      isBuy: true,
      tokenAmount: '100',
      wethAmount: quote,
      priceUsd: 1,
      blockNumber: 1n,
      transactionHash: hex(32),
      timestamp,
    });

  it('counts referee trades and trades in tokens the referee launched', async () => {
    const now = Date.now();
    const traded = hex(20);
    const launched = hex(20);
    await saveToken(traded, hex(20), now - 10 * DAY);
    await saveToken(launched, REFEREE, now - DAY);
    await repo.recordReferral!(REFEREE, REFERRER, now - 2 * DAY);
    await saveTrade(traded, REFEREE, '100', now - DAY); // referee trade, Arc pool: 0.3%
    await saveTrade(launched, hex(20), '200', now - DAY / 2); // someone trades the referee's token
    await saveTrade(traded, REFEREE, '999', now - 3 * DAY); // before the referral

    const service = new ReferralRewardsService({
      referrals: repo,
      excluded: new Set(),
      partners: new Set(),
      now: () => now,
    });
    const r = await service.forReferrer(REFERRER);
    expect(r.activeReferees).toBe(1);
    expect(r.chains).toHaveLength(1);
    expect(r.chains[0].chainId).toBe(ARC_NETWORK.chainId);
    expect(r.chains[0].trades).toBe(2);
    // (100 + 200) USDC * 0.3% protocol fee * 10% = 0.09 USDC
    expect(r.chains[0].reward).toBeCloseTo(0.09);
  });
});

describe('GET /api/referrals/rewards', () => {
  it('rejects a bad address and returns an empty summary for an unknown referrer', async () => {
    const bad = await server.fetch(
      new Request('http://localhost:3001/api/referrals/rewards?referrer=0x1'),
    );
    expect(bad.status).toBe(400);
    const res = await server.fetch(
      new Request(`http://localhost:3001/api/referrals/rewards?referrer=${hex(20)}`),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.rateBps).toBe(1_000);
    expect(body.data.chains).toEqual([]);
  });
});
