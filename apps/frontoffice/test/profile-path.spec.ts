import { describe, expect, it } from 'vitest';
import { getUserIdentity } from '@goton/shared-types';
import { getHandle, profilePath, setHandle } from '@/composables/useProfiles';

const WALLET = '0x1234567890abcdef1234567890abcdef12345678';

describe('profilePath', () => {
  it('uses the generated name until a custom username is known', () => {
    expect(profilePath(WALLET)).toBe(`/${getUserIdentity(WALLET).slug}`);
  });

  it('prefers the custom username, case-insensitively by address', () => {
    setHandle(WALLET.toUpperCase().replace('0X', '0x'), 'nova_trader');
    expect(getHandle(WALLET)).toBe('nova_trader');
    expect(profilePath(WALLET)).toBe('/nova_trader');
    setHandle(WALLET, null);
    expect(profilePath(WALLET)).toBe(`/${getUserIdentity(WALLET).slug}`);
  });
});
