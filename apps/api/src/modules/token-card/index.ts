import type { SiteUrls } from '@goton/shared-types';
import type { IpfsService } from '../ipfs';
import { BRAND_LOGO, IpfsImageLoader, renderCardPng } from '../pnl';
import { TokenCardService, type TokenCardDeps } from './application/token-card.service';
import { tokenCardSvg } from './infrastructure/token-card.svg';

export * from './application/token-card.service';
export * from './infrastructure/token-card.svg';
export * from './presentation/token-card.routes';

/** The token share card service, rendered with resvg like the PnL and invite cards. */
export function createTokenCardService(
  deps: Pick<TokenCardDeps, 'getTokenByAddress'>,
  ipfs: Pick<IpfsService, 'getFile'>,
  site: SiteUrls,
): TokenCardService {
  return new TokenCardService({
    ...deps,
    images: new IpfsImageLoader(ipfs),
    render: (card) => renderCardPng(tokenCardSvg(card, BRAND_LOGO)),
    site,
  });
}
