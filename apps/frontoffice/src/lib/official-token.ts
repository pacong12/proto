import { CHAINS } from '@goton/shared-types';

/**
 * Whether a token is goton's own $GOTON ('main' or 'community'), a different token that uses the
 * GOTON name or ticker ('impostor'), or neither (null). Copycat "GOTON" tokens exist on other
 * launchpads and can be launched on goton too, so the UI marks the real ones and warns on the rest.
 */
export type OfficialTokenStatus = 'main' | 'community' | 'impostor' | null;

const normalize = (text: string | undefined) => (text ?? '').replace(/[\s$._-]/g, '').toLowerCase();

export function officialTokenStatus(token: {
  address: string;
  name?: string;
  symbol?: string;
}): OfficialTokenStatus {
  const address = token.address.toLowerCase();
  for (const chain of CHAINS) {
    const official = chain.contracts.officialToken;
    if (official && official.toLowerCase() === address) {
      return chain.contracts.officialTokenRole === 'community' ? 'community' : 'main';
    }
  }
  if (normalize(token.symbol) === 'goton' || normalize(token.name) === 'goton') return 'impostor';
  return null;
}

/** The main $GOTON: its address and network name, for the copycat warning. */
export function mainOfficialToken(): { address: `0x${string}`; chainName: string } | null {
  const chain = CHAINS.find(
    (c) => c.contracts.officialToken && c.contracts.officialTokenRole === 'main',
  );
  return chain?.contracts.officialToken
    ? { address: chain.contracts.officialToken, chainName: chain.name }
    : null;
}
