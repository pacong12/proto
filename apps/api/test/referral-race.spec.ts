import { afterAll, describe, expect, it } from 'vitest';
import { ARC_NETWORK, type LaunchedTokenEntity } from '@goton/shared-types';
import { SqliteTokenRepository } from '../src/app/storage/sqlite-token.repository';
import {
  DEFAULT_RACE,
  rankReferralRace,
  raceConfigFromEnv,
  raceStatus,
  ReferralRaceService,
  type RaceReferralRow,
} from '../src/modules/referrals';
import { server } from '../src/server';

const hex = (bytes: number) =>
  `0x${Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')}` as `0x${string}`;

const A = '0x00000000000000000000000000000000000000a1';
const B = '0x00000000000000000000000000000000000000b2';
const TEAM = '0x00000000000000000000000000000000000000c3';
const DAY = 24 * 60 * 60 * 1000;
const rules = { minUsd: 5, prizes: [300, 200, 100] };

const row = (referrer: string, over: Partial<RaceReferralRow> = {}): RaceReferralRow => ({
  referrer,
  referee: hex(20),
  tradeUsd: 10,
  launches: 0,
  ...over,
});

describe('rankReferralRace', () => {
  it('counts a referral once its referee trades the minimum or launches a token', () => {
    const board = rankReferralRace(
      [
        row(A),
        row(A, { tradeUsd: 4.99 }),
        row(A, { tradeUsd: 0, launches: 1 }),
        row(B, { tradeUsd: 5 }),
      ],
      rules,
      new Set(),
    );
    expect(board).toEqual([
      { rank: 1, referrer: A, valid: 2, total: 3, prize: 300 },
      { rank: 2, referrer: B, valid: 1, total: 1, prize: 200 },
    ]);
  });

  it('leaves out team wallets, self-referrals, duplicates and referrers with no valid referral', () => {
    const referee = hex(20);
    const board = rankReferralRace(
      [
        row(TEAM),
        row(A, { referee: TEAM }),
        row(A, { referee: A }),
        row(A, { referee }),
        row(A, { referee: referee.toUpperCase().replace('0X', '0x') }),
        row(B, { tradeUsd: 1 }),
      ],
      rules,
      new Set([TEAM]),
    );
    expect(board).toEqual([{ rank: 1, referrer: A, valid: 1, total: 1, prize: 300 }]);
  });

  it('breaks ties by total referrals, then by address, and pays nothing past the prize places', () => {
    const C = '0x00000000000000000000000000000000000000d4';
    const D = '0x00000000000000000000000000000000000000e5';
    const board = rankReferralRace(
      [row(D), row(C), row(B), row(B, { tradeUsd: 0 }), row(A)],
      rules,
      new Set(),
    );
    expect(board.map((s) => [s.referrer, s.prize])).toEqual([
      [B, 300],
      [A, 200],
      [C, 100],
      [D, 0],
    ]);
  });
});

describe('race config', () => {
  it('runs the current race from Dec 15 to Jan 14 ET for 1M GOTON', () => {
    expect(new Date(DEFAULT_RACE.startsAt).toISOString()).toBe('2026-12-15T05:00:00.000Z');
    expect(new Date(DEFAULT_RACE.endsAt).toISOString()).toBe('2027-01-15T04:59:59.999Z');
    expect(DEFAULT_RACE.prizes.reduce((a, b) => a + b, 0)).toBe(1_000_000);
    expect(raceConfigFromEnv({})).toEqual(DEFAULT_RACE);
  });

  it('reads overrides from env and ignores bad values', () => {
    const c = raceConfigFromEnv({
      REFERRAL_RACE_START: '2027-02-01T00:00:00-05:00',
      REFERRAL_RACE_END: 'soon',
      REFERRAL_RACE_MIN_USD: '10',
      REFERRAL_RACE_PRIZES: '100, 50, x',
    });
    expect(c.startsAt).toBe(Date.parse('2027-02-01T05:00:00Z'));
    expect(c.endsAt).toBe(DEFAULT_RACE.endsAt);
    expect(c.minUsd).toBe(10);
    expect(c.prizes).toEqual([100, 50]);
  });

  it('reports the status around the window', () => {
    const w = { startsAt: 100, endsAt: 200 };
    expect(raceStatus(w, 99)).toBe('upcoming');
    expect(raceStatus(w, 100)).toBe('live');
    expect(raceStatus(w, 200)).toBe('live');
    expect(raceStatus(w, 201)).toBe('ended');
  });
});

describe('ReferralRaceService with SQLite', () => {
  const repo = new SqliteTokenRepository(':memory:');
  afterAll(() => repo.close());

  const start = Date.parse('2027-03-01T00:00:00Z');
  const end = start + 30 * DAY;

  const saveToken = (deployer: string, createdAt: number) =>
    repo.save({
      address: hex(20),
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

  /** A trade of `tokens` whole tokens at `priceUsd` each. */
  const saveTrade = (trader: string, tokens: number, priceUsd: number, timestamp: number) =>
    repo.saveTrade({
      id: hex(32),
      tokenAddress: hex(20),
      poolAddress: hex(32),
      trader: trader as `0x${string}`,
      isBuy: true,
      tokenAmount: (BigInt(tokens) * 10n ** 18n).toString(),
      wethAmount: '1',
      priceUsd,
      blockNumber: 1n,
      transactionHash: hex(32),
      timestamp,
    });

  it('ranks referrers from referrals, trades and launches inside the window', async () => {
    const trader = hex(20);
    const launcher = hex(20);
    const early = hex(20);
    const late = hex(20);
    await repo.recordReferral!(trader, A, start - DAY);
    await repo.recordReferral!(launcher, A, start + DAY);
    await repo.recordReferral!(early, B, start + DAY);
    await repo.recordReferral!(late, B, end + DAY); // after the race: not counted at all
    await saveTrade(trader, 100, 0.03, start + DAY); // $3
    await saveTrade(trader, 100, 0.03, start + 2 * DAY); // $6 in total: valid
    await saveTrade(early, 1_000, 1, start - DAY); // before the race
    await saveTrade(late, 1_000, 1, start + 2 * DAY);
    await saveToken(launcher, Math.floor((start + 3 * DAY) / 1000)); // seconds, scaled up

    const service = new ReferralRaceService({
      referrals: repo,
      config: { ...DEFAULT_RACE, startsAt: start, endsAt: end },
      excluded: new Set(),
      now: () => start + 5 * DAY,
    });
    const board = await service.board();
    expect(board.status).toBe('live');
    expect(board.totalPrize).toBe(1_000_000);
    expect(board.standings).toEqual([{ rank: 1, referrer: A, valid: 2, total: 2, prize: 300_000 }]);
  });

  it('shows no standings before the race starts', async () => {
    const service = new ReferralRaceService({
      referrals: repo,
      config: { ...DEFAULT_RACE, startsAt: start, endsAt: end },
      excluded: new Set(),
      now: () => start - 1,
    });
    const board = await service.board();
    expect(board.status).toBe('upcoming');
    expect(board.standings).toEqual([]);
  });
});

describe('GET /api/referrals/race', () => {
  it('returns the rules and standings, and rejects a bad referrer', async () => {
    const bad = await server.fetch(
      new Request('http://localhost:3001/api/referrals/race?referrer=0x1'),
    );
    expect(bad.status).toBe(400);
    const res = await server.fetch(
      new Request(`http://localhost:3001/api/referrals/race?referrer=${hex(20)}`),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.minUsd).toBe(5);
    expect(body.data.totalPrize).toBe(1_000_000);
    expect(Array.isArray(body.data.standings)).toBe(true);
    expect(body.data.you).toBeNull();
  });
});
