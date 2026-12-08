import { afterEach, describe, expect, it, vi } from 'vitest';
import { SqliteTokenRepository } from '../src/app/storage/sqlite-token.repository';
import { createSessionToken } from '../src/core/auth/session';
import { server } from '../src/server';

const DAY = 24 * 60 * 60 * 1000;
// Distinct wallets per test: the server's repository is shared across the file.
const wallet = (n: number) => `0x${n.toString(16).padStart(40, 'a')}`;

function putHandle(address: string, handle: string | null, sessionFor?: string) {
  return server.fetch(
    new Request(`http://localhost:3001/api/profiles/${address}/handle`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionFor ? { Authorization: `Bearer ${createSessionToken(sessionFor).token}` } : {}),
      },
      body: JSON.stringify({ handle }),
    }),
  );
}

const get = (path: string) => server.fetch(new Request(`http://localhost:3001${path}`));

describe('custom usernames: store', () => {
  afterEach(() => vi.useRealTimers());

  it('sets, keeps, and resolves a handle, case-insensitively', async () => {
    const repo = new SqliteTokenRepository(':memory:');
    const alice = wallet(1);
    expect(await repo.setHandle(alice, 'Alice', 30 * DAY)).toEqual({
      status: 'ok',
      handle: 'alice',
    });
    expect(await repo.getHandle(alice)).toBe('alice');
    expect(await repo.findAddressByIdentity('@ALICE')).toBe(alice);
    // Setting the same handle again is not a change and does not hit the cooldown.
    expect(await repo.setHandle(alice, 'alice', 30 * DAY)).toEqual({
      status: 'ok',
      handle: 'alice',
    });
  });

  it('refuses a handle another wallet holds', async () => {
    const repo = new SqliteTokenRepository(':memory:');
    await repo.setHandle(wallet(2), 'taken', 30 * DAY);
    expect(await repo.setHandle(wallet(3), 'TAKEN', 30 * DAY)).toEqual({ status: 'taken' });
  });

  it('waits out the cooldown between changes, removal included', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-01T00:00:00Z') });
    const repo = new SqliteTokenRepository(':memory:');
    const bob = wallet(4);
    await repo.setHandle(bob, 'bob', 30 * DAY);

    const early = await repo.setHandle(bob, 'bobby', 30 * DAY);
    expect(early).toEqual({ status: 'cooldown', retryAt: Date.now() + 30 * DAY });
    expect(await repo.setHandle(bob, null, 30 * DAY)).toMatchObject({ status: 'cooldown' });

    vi.setSystemTime(new Date('2026-12-31T00:00:01Z'));
    expect(await repo.setHandle(bob, 'bobby', 30 * DAY)).toEqual({ status: 'ok', handle: 'bobby' });
    // The old name is free again for anyone.
    expect(await repo.findAddressByHandle('bob')).toBeNull();
  });
});

describe('custom usernames: API', () => {
  it('needs the wallet’s own session', async () => {
    expect((await putHandle(wallet(10), 'owner10')).status).toBe(401);
    expect((await putHandle(wallet(10), 'owner10', wallet(11))).status).toBe(403);
  });

  it('sets a handle and resolves the profile by it', async () => {
    const me = wallet(12);
    const res = await putHandle(me, '@Nova_Trader', me);
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ address: me, handle: 'nova_trader' });

    const user = await (await get('/api/users/nova_trader')).json();
    expect(user.data).toMatchObject({ address: me, handle: 'nova_trader' });
    const profile = await (await get(`/api/profiles/${me}`)).json();
    expect(profile.data.handle).toBe('nova_trader');
  });

  it('rejects invalid, reserved and brand handles', async () => {
    const me = wallet(13);
    for (const bad of ['ab', 'launchpad', 'novaquartztitan-f0f4', '0xabc', 'gotonfun']) {
      const res = await putHandle(me, bad, me);
      expect(res.status, bad).toBe(400);
      expect((await res.json()).error.code).toBe('INVALID_HANDLE');
    }
  });

  it('grants brand handles to the wallets in BRAND_HANDLE_OWNERS', async () => {
    const team = wallet(14);
    vi.stubEnv('BRAND_HANDLE_OWNERS', `${wallet(99)}, ${team}`);
    try {
      expect((await putHandle(team, 'gotonfun', team)).status).toBe(200);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('reports a taken handle and its availability', async () => {
    const first = wallet(15);
    const second = wallet(16);
    expect((await putHandle(first, 'firstcome', first)).status).toBe(200);

    const res = await putHandle(second, 'FirstCome', second);
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('HANDLE_TAKEN');

    const forOther = await (await get(`/api/handles/firstcome?viewer=${second}`)).json();
    expect(forOther.data).toMatchObject({ available: false, reason: 'taken' });
    const forOwner = await (await get(`/api/handles/firstcome?viewer=${first}`)).json();
    expect(forOwner.data).toMatchObject({ available: true });
    const invalid = await (await get('/api/handles/launchpad')).json();
    expect(invalid.data).toMatchObject({ available: false, reason: 'reserved' });
    const free = await (await get('/api/handles/somethingfree')).json();
    expect(free.data).toMatchObject({ available: true, handle: 'somethingfree' });
  });

  it('answers a change during the cooldown with 429 and Retry-After', async () => {
    const me = wallet(17);
    expect((await putHandle(me, 'cooldownone', me)).status).toBe(200);
    const res = await putHandle(me, 'cooldowntwo', me);
    expect(res.status).toBe(429);
    expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(29 * 24 * 60 * 60);
    expect((await res.json()).error.code).toBe('HANDLE_COOLDOWN');
  });
});

describe('custom usernames: release hold', () => {
  afterEach(() => vi.useRealTimers());
  const HOLD = 90 * DAY;

  it('keeps a released name for its previous owner, then frees it', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-01T00:00:00Z') });
    const repo = new SqliteTokenRepository(':memory:');
    const alice = wallet(40);
    const mallory = wallet(41);
    await repo.setHandle(alice, 'alpha', 30 * DAY, HOLD);

    vi.setSystemTime(new Date('2027-01-05T00:00:00Z'));
    expect(await repo.setHandle(alice, 'alpha2', 30 * DAY, HOLD)).toEqual({
      status: 'ok',
      handle: 'alpha2',
    });
    // Old links keep resolving to Alice, and nobody else can take the old name.
    expect(await repo.findAddressByIdentity('alpha')).toBe(alice);
    expect(await repo.setHandle(mallory, 'alpha', 30 * DAY, HOLD)).toEqual({ status: 'held' });

    vi.setSystemTime(new Date('2027-04-06T00:00:00Z'));
    expect(await repo.findAddressByIdentity('alpha')).toBeNull();
    expect(await repo.setHandle(mallory, 'alpha', 30 * DAY, HOLD)).toEqual({
      status: 'ok',
      handle: 'alpha',
    });
  });

  it('lets the previous owner take a held name back', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-01T00:00:00Z') });
    const repo = new SqliteTokenRepository(':memory:');
    const bob = wallet(42);
    await repo.setHandle(bob, 'bravo', 30 * DAY, HOLD);
    vi.setSystemTime(new Date('2027-01-05T00:00:00Z'));
    await repo.setHandle(bob, null, 30 * DAY, HOLD);
    vi.setSystemTime(new Date('2027-02-10T00:00:00Z'));
    expect(await repo.setHandle(bob, 'bravo', 30 * DAY, HOLD)).toEqual({
      status: 'ok',
      handle: 'bravo',
    });
    expect(await repo.findHandleHolder('bravo', HOLD)).toBeNull();
  });

  it('holds a name released by a data erasure', async () => {
    const repo = new SqliteTokenRepository(':memory:');
    const carol = wallet(43);
    await repo.setHandle(carol, 'charlie', 30 * DAY, HOLD);
    await repo.deleteUserData(carol);
    expect(await repo.findAddressByIdentity('charlie')).toBe(carol);
    expect(await repo.setHandle(wallet(44), 'charlie', 30 * DAY, HOLD)).toEqual({
      status: 'held',
    });
  });
});

describe('custom usernames: batch lookup', () => {
  it('returns the handles of many wallets, null for the rest', async () => {
    const a = wallet(50);
    const b = wallet(51);
    expect((await putHandle(a, 'batchone', a)).status).toBe(200);
    const res = await (await get(`/api/handles?addresses=${a},${b}`)).json();
    expect(res.data).toEqual({ [a]: 'batchone', [b]: null });
  });

  it('rejects a missing, oversized or malformed list', async () => {
    expect((await get('/api/handles?addresses=')).status).toBe(400);
    expect((await get('/api/handles?addresses=notanaddress')).status).toBe(400);
    const many = Array.from({ length: 101 }, (_, i) => wallet(1000 + i)).join(',');
    expect((await get(`/api/handles?addresses=${many}`)).status).toBe(400);
  });
});
