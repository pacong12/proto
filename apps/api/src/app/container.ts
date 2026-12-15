import { ChainRegistry } from '../modules/chains';
import {
  ViemChainIndexerAdapter,
  CalculatePricingUseCase,
  GetTokensUseCase,
  GetTokenByAddressUseCase,
  GetHoldersUseCase,
  GetDevActivityUseCase,
  GetCreatorReputationUseCase,
  TokenController,
  CoinGeckoPriceFeedAdapter,
} from '../modules/tokens';
import { SqliteTokenRepository } from './storage/sqlite-token.repository';
import { TradeSyncService, EventPollerService } from '../modules/indexer';
import { SecurityGateService, SecurityController } from '../modules/security';
import {
  createIpfsService,
  IpfsController,
  UploadGuard,
  uploadDiskFreeBytes,
} from '../modules/ipfs';
import {
  logger,
  HttpRequestTracker,
  DevopsController,
  RedisCacheAdapter,
  InMemoryCacheAdapter,
  FallbackCacheAdapter,
} from '../modules/observability';
import { RateLimiter, SiweNonceStore } from '../core';
import {
  GetTradesUseCase,
  GetRecentTradesUseCase,
  GetTopTradersUseCase,
  GetCandlesticksUseCase,
  TradeController,
} from '../modules/trades';
import { DexScreenerService, GeckoTerminalService } from '../modules/dex';
import { createPnlService } from '../modules/pnl';
import {
  createInviteCardService,
  parseWalletList,
  claimTreesDir,
  FileClaimTreeStore,
  raceConfigFromEnv,
  ReferralClaimsService,
  ReferralRaceService,
  ReferralRewardsService,
} from '../modules/referrals';
import { LeaderboardService } from '../modules/leaderboard';
import { createTokenCardService } from '../modules/token-card';
import { ExternalSwapService, UniswapTradingApiClient, parseIntegratorFee } from '../modules/swap';
import { CommunityService } from '../modules/community';
import { readSecret } from '../core/secrets';
import { resolveSiteUrls } from '@goton/shared-types';

/** Composition root: every service the routes and the background jobs share. */
const redisUrl = process.env.REDIS_URL || undefined;
const redisCache = new RedisCacheAdapter(redisUrl, logger);
// In-memory fallback for rate limiting when Redis is unavailable.
export const memoryCache = new InMemoryCacheAdapter();
// Unified cache: Redis when available, transparent in-memory when not.
export const cache = new FallbackCacheAdapter(redisCache, new InMemoryCacheAdapter());
/** Single-use nonces for wallet sign-in messages (GT-03). */
export const siweNonces = new SiweNonceStore(cache);

export const repository = new SqliteTokenRepository();
export const chainIndexer = new ViemChainIndexerAdapter();
export const priceFeed = new CoinGeckoPriceFeedAdapter({
  initialPrice: process.env.NODE_ENV === 'test' ? 2500 : undefined,
});
export const calculatePricing = new CalculatePricingUseCase();
export const getTokensUseCase = new GetTokensUseCase(
  repository,
  chainIndexer,
  priceFeed,
  calculatePricing,
);
export const getTokenByAddressUseCase = new GetTokenByAddressUseCase(
  repository,
  chainIndexer,
  calculatePricing,
  priceFeed,
  Date.now,
  (token) => tradeSync.scheduleBackfill(token),
);
export const tokenController = new TokenController(
  getTokensUseCase,
  getTokenByAddressUseCase,
  new GetHoldersUseCase(repository),
  new GetDevActivityUseCase(repository),
  new GetCreatorReputationUseCase(repository),
);

export const getTradesUseCase = new GetTradesUseCase(repository);
export const getRecentTradesUseCase = new GetRecentTradesUseCase(repository);
export const getTopTradersUseCase = new GetTopTradersUseCase(repository, repository, priceFeed);
export const getCandlesticksUseCase = new GetCandlesticksUseCase(repository, priceFeed);

export const tradeController = new TradeController(
  getTradesUseCase,
  getRecentTradesUseCase,
  getTopTradersUseCase,
  getCandlesticksUseCase,
);

export const securityGateService = new SecurityGateService();
export const securityController = new SecurityController(securityGateService);

/** Community chat and discussions. Moderators: comma-separated wallets in COMMUNITY_MODERATORS. */
export const communityService = new CommunityService(
  repository.community,
  cache,
  (process.env.COMMUNITY_MODERATORS ?? '').split(','),
);

/** External swaps (Uniswap Trading API): disabled until UNISWAP_API_KEY is set. */
const uniswapApiKey = readSecret('UNISWAP_API_KEY');
export const externalSwapService = new ExternalSwapService(
  uniswapApiKey ? new UniswapTradingApiClient(uniswapApiKey) : null,
  securityGateService,
  parseIntegratorFee(
    process.env.UNISWAP_INTEGRATOR_FEE_BIPS,
    process.env.UNISWAP_INTEGRATOR_FEE_RECIPIENT,
  ),
);

export const ipfsService = createIpfsService();
export const ipfsController = new IpfsController(ipfsService);
/** Signed-in, per-day bounded uploads that never eat the database's disk reserve (GT-02). */
export const uploadGuard = new UploadGuard(cache, uploadDiskFreeBytes);

export const chainRegistry = new ChainRegistry(priceFeed);

export const dexScreenerService = new DexScreenerService(repository, chainRegistry);
export const geckoTerminalService = new GeckoTerminalService(
  repository,
  getTokenByAddressUseCase,
  getCandlesticksUseCase,
);

/** The frontoffice's public URLs (VITE_APP_URL, else goton.fun), for links the API builds. */
export const siteUrls = resolveSiteUrls({ appUrl: process.env.VITE_APP_URL });

export const pnlService = createPnlService(
  {
    trades: repository,
    profiles: repository,
    getTokenByAddress: getTokenByAddressUseCase,
    getCandlesticks: getCandlesticksUseCase,
  },
  ipfsService,
  siteUrls,
);

/** Shareable token cards: a token's stage and market cap with a QR of its page. */
export const tokenCardService = createTokenCardService(
  { getTokenByAddress: getTokenByAddressUseCase },
  ipfsService,
  siteUrls,
);

/** Shareable invite cards: a wallet's name and photo with a QR of its referral link. */
export const inviteCardService = createInviteCardService(
  { profiles: repository, referrals: repository },
  ipfsService,
  siteUrls,
);

/**
 * Referral rewards (ADR 004). REFERRAL_EXCLUDE lists team wallets that never earn or count;
 * REFERRAL_PARTNERS lists referrers the team approved for the partner rate.
 */
export const referralRewardsService = new ReferralRewardsService({
  referrals: repository,
  excluded: parseWalletList(process.env.REFERRAL_EXCLUDE),
  partners: parseWalletList(process.env.REFERRAL_PARTNERS),
});

/**
 * The Referral Race board. REFERRAL_RACE_* override the current race; REFERRAL_RACE_EXCLUDE adds
 * wallets (such as the prize wallet) to the team wallets in REFERRAL_EXCLUDE.
 */
export const referralRaceService = new ReferralRaceService({
  referrals: repository,
  config: raceConfigFromEnv(process.env),
  excluded: new Set([
    ...parseWalletList(process.env.REFERRAL_EXCLUDE),
    ...parseWalletList(
      process.env.REFERRAL_RACE_EXCLUDE ?? '0xbc42a5c817516fc2721260b1d07212fac03bf0f4',
    ),
  ]),
});

/** Referral claims proofs (ADR 004 phase 2), from the trees in REFERRAL_CLAIMS_DIR. */
export const referralClaimsService = new ReferralClaimsService(
  new FileClaimTreeStore(claimTreesDir()),
);

/** Weekly and monthly leaders; team wallets (REFERRAL_EXCLUDE) never rank. */
export const leaderboardService = new LeaderboardService(
  repository.leaderboard,
  parseWalletList(process.env.REFERRAL_EXCLUDE),
);

/** One event poller per supported chain, keyed by chain ID. */
export const pollers = new Map(
  chainRegistry
    .getAllChains()
    .map(
      (chain) =>
        [
          chain.chainId,
          new EventPollerService(
            chain.client,
            repository,
            chainIndexer,
            calculatePricing,
            priceFeed,
            chain.network,
          ),
        ] as const,
    ),
);

export const requestTracker = new HttpRequestTracker(logger, redisCache);
export const devopsController = new DevopsController(requestTracker);

// Rate limiting: namespaced by tier so crawler and API buckets do not collide.
export const rateLimiter = new RateLimiter(redisCache, memoryCache, logger);

/** Indexes trades the live pollers missed (late tokens, the app's own transactions). */
export const tradeSync = new TradeSyncService(repository, cache, chainRegistry, pollers, logger);

export type AppContainer = typeof import('./container');
