import { describe, expect, it } from 'vitest';
import { getUserIdentity } from '@goton/shared-types';
import { setHandle, userIdentity } from '@/composables/useProfiles';
import { referralCode, withReferral } from '@/lib/referral';

const WALLET = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd';

describe('usernames across the app', () => {
  it('names and links a wallet by its generated name until a custom username is known', () => {
    const id = getUserIdentity(WALLET);
    expect(userIdentity(WALLET)).toEqual({
      label: id.displayName,
      at: id.name,
      path: `/${id.slug}`,
    });
    expect(referralCode(WALLET)).toBe(id.slug);
  });

  it('uses the custom username for names, links and referral codes', () => {
    setHandle(WALLET, 'gotonfun');
    expect(userIdentity(WALLET)).toEqual({ label: 'gotonfun', at: 'gotonfun', path: '/gotonfun' });
    expect(referralCode(WALLET)).toBe('gotonfun');
    expect(withReferral('https://goton.fun/', WALLET)).toBe('https://goton.fun/?ref=gotonfun');
    setHandle(WALLET, null);
  });
});
