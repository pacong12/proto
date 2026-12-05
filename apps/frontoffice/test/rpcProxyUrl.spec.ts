import { describe, expect, it } from 'vitest';
import { ARC_NETWORK, ROBINHOOD_NETWORK } from '@goton/shared-types';
import { rpcProxyUrl } from '../src/lib/viem-client';

describe('rpcProxyUrl', () => {
  it('points at the same-origin proxy for chains that have one', () => {
    expect(rpcProxyUrl(ROBINHOOD_NETWORK, 'https://goton.fun')).toBe(
      'https://goton.fun/rpc/robinhood',
    );
  });

  it('is null for chains without a proxy', () => {
    expect(rpcProxyUrl(ARC_NETWORK, 'https://goton.fun')).toBeNull();
  });
});
