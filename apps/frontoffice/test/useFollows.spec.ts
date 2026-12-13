import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));
vi.mock('@/lib/session', () => ({
  getSessionHeaders: async () => ({ Authorization: 'Bearer t' }),
}));

import { useFollows } from '@/composables/useFollows';

const VIEWER = '0x00000000000000000000000000000000000000Aa';
const ALICE = '0x00000000000000000000000000000000000000Bb';
const BOB = '0x00000000000000000000000000000000000000Cc';

function sentBody(call: number): { userAddress: string; follow: boolean } {
  return JSON.parse((apiFetch.mock.calls[call][1] as { body: string }).body);
}

describe('useFollows', () => {
  beforeEach(() => apiFetch.mockReset());

  it('sends the intent, unfollow when following, so a stale view cannot flip it back', async () => {
    const f = useFollows();
    apiFetch.mockResolvedValueOnce({
      success: true,
      data: { followers: 1, following: 0, isFollowing: true },
    });
    await f.load(ALICE, VIEWER);

    apiFetch.mockResolvedValueOnce({ success: true, data: { following: false, followers: 0 } });
    await f.toggle(ALICE, VIEWER);
    expect(sentBody(1)).toEqual({ userAddress: VIEWER, follow: false });
    expect(f.stats.value.isFollowing).toBe(false);

    apiFetch.mockResolvedValueOnce({ success: true, data: { following: true, followers: 1 } });
    await f.toggle(ALICE, VIEWER);
    expect(sentBody(2)).toEqual({ userAddress: VIEWER, follow: true });
  });

  it('drops the previous profile state when the profile changes', async () => {
    const f = useFollows();
    apiFetch.mockResolvedValueOnce({
      success: true,
      data: { followers: 5, following: 0, isFollowing: true },
    });
    await f.load(ALICE, VIEWER);
    expect(f.stats.value.isFollowing).toBe(true);

    // Bob's stats fail to load: the button must not keep showing Alice's follow.
    apiFetch.mockRejectedValueOnce(new Error('offline'));
    await f.load(BOB, VIEWER);
    expect(f.stats.value).toEqual({ followers: 0, following: 0, isFollowing: false });
  });
});
