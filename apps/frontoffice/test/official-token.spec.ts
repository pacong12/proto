import { describe, expect, it } from 'vitest';
import { CHAINS } from '@goton/shared-types';
import { mainOfficialToken, officialTokenStatus } from '../src/lib/official-token';

describe('officialTokenStatus', () => {
  const main = CHAINS.find((c) => c.contracts.officialTokenRole === 'main');
  const community = CHAINS.find((c) => c.contracts.officialTokenRole === 'community');

  it('marks the main and community $GOTON by address, in any letter case', () => {
    if (main?.contracts.officialToken) {
      expect(
        officialTokenStatus({
          address: main.contracts.officialToken.toUpperCase().replace('0X', '0x'),
        }),
      ).toBe('main');
    }
    if (community?.contracts.officialToken) {
      expect(officialTokenStatus({ address: community.contracts.officialToken })).toBe('community');
    }
  });

  it('flags other tokens that use the GOTON name or ticker', () => {
    const address = `0x${'1'.repeat(40)}`;
    expect(officialTokenStatus({ address, symbol: '$GOTON' })).toBe('impostor');
    expect(officialTokenStatus({ address, name: 'Go Ton', symbol: 'GT' })).toBe('impostor');
    expect(officialTokenStatus({ address, name: 'Cat', symbol: 'CAT' })).toBeNull();
  });

  it('points copycats to the main token', () => {
    expect(mainOfficialToken()?.address).toBe(main?.contracts.officialToken);
  });
});
