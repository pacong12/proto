import { CHAINS, resolveTokenNetwork, type SiteUrls } from '@goton/shared-types';
import { NotFoundError } from '../../../core/errors/app-error';
import type { GetTokenByAddressUseCase } from '../../tokens';

/** What a token's share card shows. */
export interface TokenCard {
  address: string;
  name: string;
  symbol: string;
  chainName: string;
  /** The token's logo as a PNG data URL, or null to draw its initial. */
  logo: string | null;
  /** 'curve' with its progress (0-1), 'graduated', or 'pool' for direct launches. */
  stage: 'curve' | 'graduated' | 'pool';
  progress: number;
  marketCapUsd: number;
  /** The main $GOTON or a GOTON community token launched by the team. */
  official: 'main' | 'community' | null;
  /** The token page, with the sharer's referral code when given, for the QR code. */
  url: string;
}

export interface TokenCardDeps {
  getTokenByAddress: Pick<GetTokenByAddressUseCase, 'execute'>;
  images: { pngDataUrl(uri: string): Promise<string | null> };
  render(card: TokenCard): Uint8Array | Promise<Uint8Array>;
  site: Pick<SiteUrls, 'appUrl'>;
}

/** A referral code: a wallet or a username, as the frontoffice writes into ?ref=. */
const REF = /^[A-Za-z0-9_.-]{2,64}$/;

/** A token's shareable card: what it is, how far along, and a QR to its page. */
export class TokenCardService {
  constructor(private readonly deps: TokenCardDeps) {}

  async card(address: `0x${string}`, ref?: string | null): Promise<TokenCard> {
    const detail = await this.deps.getTokenByAddress.execute(address);
    if (!detail) throw new NotFoundError('Token not found');
    const { token, marketData } = detail;
    const network = resolveTokenNetwork(token);
    const lower = address.toLowerCase();
    const officialChain = CHAINS.find((c) => c.contracts.officialToken?.toLowerCase() === lower);
    const official = officialChain
      ? officialChain.contracts.officialTokenRole === 'community'
        ? 'community'
        : 'main'
      : null;
    const graduated =
      !!marketData.isGraduated || !!token.isGraduated || (marketData.graduationProgress ?? 0) >= 1;
    const stage = token.version === 'v4' ? 'pool' : graduated ? 'graduated' : 'curve';
    const url = new URL(`${this.deps.site.appUrl}/token/${lower}`);
    if (ref && REF.test(ref)) url.searchParams.set('ref', ref);
    return {
      address: lower,
      name: token.name,
      symbol: token.symbol,
      chainName: network.name,
      logo: token.logo ? await this.deps.images.pngDataUrl(token.logo) : null,
      stage,
      progress: Math.max(0, Math.min(1, marketData.graduationProgress ?? 0)),
      marketCapUsd: marketData.marketCapUsd ?? 0,
      official,
      url: url.toString(),
    };
  }

  async png(address: `0x${string}`, ref?: string | null): Promise<Uint8Array> {
    return this.deps.render(await this.card(address, ref));
  }
}
