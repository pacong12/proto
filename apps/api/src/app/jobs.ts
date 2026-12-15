import { privateKeyToAccount } from 'viem/accounts';
import { EventPollerService } from '../modules/indexer';
import {
  RATE_LIMITED,
  GraduationKeeperService,
  LimitOrderKeeperService,
  SourceVerifyKeeperService,
  V4BuybackKeeperService,
} from '../modules/keepers';
import { logger } from '../modules/observability';
import { CheckAlertsService } from '../modules/alerts';
import { PushSender } from '../modules/push';
import { TelegramApiClient, TelegramBotService } from '../modules/telegram';
import { createWalletClient, type Hex } from 'viem';
import { CHAINS, nativeWeiPerQuoteUnit } from '@goton/shared-types';
import { rpcTransport } from '../core';
import { subscribeLaunchEvents } from '../core/launch-events';
import { readSecret } from '../core/secrets';
import {
  offsiteBackupFromEnv,
  shipBackup,
  type OffsiteBackup,
} from '../core/sqlite/offsite-backup';
import { nextPollDelay } from './poll-delay';
import {
  repository,
  getTokenByAddressUseCase,
  chainRegistry,
  pollers,
  siteUrls,
  cache,
  communityService,
} from './container';

/** Starts the pollers, keepers and maintenance timers (none in tests). */
export function startBackgroundJobs(): void {
  // Background event poller loop, one per supported chain.
  //
  // Strategy: adaptive polling with getLogs (HTTP-only RPC — no WebSocket available).
  //
  // Why getLogs polling and not watchContractEvent / WebSocket:
  //   - The chains' RPC endpoints expose HTTP only; no wss:// available.
  //   - viem watchContractEvent over HTTP is identical to getLogs polling internally,
  //     but lacks lastPolledBlock tracking (events lost on restart) and batching.
  //   - getLogs polling is reliable, idempotent, and retries the same block range
  //     on failure without permanently skipping data.
  //
  // Adaptive interval, per chain (NetworkConfig.indexerPollMs; INDEXER_POLL_ACTIVE_MS and
  // INDEXER_POLL_IDLE_MS override every chain):
  //   - Idle (no events found last cycle) → low RPC load
  //   - Active (events found last cycle) → trades show up within about a second on Robinhood
  //   - Catch-up: while the cursor is behind the head (after a restart or an RPC outage), poll
  //     again after POLL_INTERVAL_CATCH_UP_MS until it is current.
  //   - Block times are 250ms to 500ms. One cycle covers up to INDEXER_MAX_BLOCK_RANGE (2,000)
  //     blocks, far more than an idle interval produces.
  //
  // Chains are staggered by 30s to avoid simultaneous RPC bursts.
  // Recursive setTimeout (not setInterval) ensures a slow RPC cycle never overlaps the next.
  const POLL_INTERVAL_CATCH_UP_MS = 250; // behind the head → keep going
  const POLL_STAGGER_MS = 30_000;

  const intervalsOf = (chainId: number) => {
    const { indexerPollMs } = chainRegistry.getChainById(chainId).network;
    return {
      active: Number(process.env.INDEXER_POLL_ACTIVE_MS?.trim() || indexerPollMs.active),
      idle: Number(process.env.INDEXER_POLL_IDLE_MS?.trim() || indexerPollMs.idle),
    };
  };

  function schedulePoll(
    poller: EventPollerService,
    interval: { active: number; idle: number },
    delayMs: number,
  ): void {
    setTimeout(async () => {
      const base = { previousMs: delayMs, interval, catchUpMs: POLL_INTERVAL_CATCH_UP_MS };
      let next: number;
      try {
        const found = await poller.pollEvents();
        // Tighten the interval while there is trading or a backlog; relax when idle. pollEvents
        // reports a failed cycle (a rate-limited RPC) through lastPollFailed rather than throwing,
        // and isBehind still holds the last good cycle's answer: back off, never 250ms retries.
        next = nextPollDelay({
          ...base,
          failed: poller.lastPollFailed,
          behind: poller.isBehind,
          found,
        });
      } catch {
        // Non-fatal: lastPolledBlock did not advance, so a later cycle retries the same range,
        // after a growing delay so a rate-limited RPC is not hit again at once.
        next = nextPollDelay({ ...base, failed: true, behind: false, found: 0 });
      }
      schedulePoll(poller, interval, next);
    }, delayMs);
  }
  [...pollers.entries()].forEach(([chainId, poller], i) => {
    const interval = intervalsOf(chainId);
    schedulePoll(poller, interval, interval.idle + i * POLL_STAGGER_MS);
  });

  // ---------------------------------------------------------------------------
  // TWAP-guarded buyback keeper (AUD-HIGH-05 / TKT-06). Enabled with KEEPER_PRIVATE_KEY(_FILE); the
  // contract enforces the price guard, so the key only pays gas and can never pick a bad price.
  // The same keeper first collects each pool's LP fees into its splitter (holder dividends,
  // creator, burn and protocol shares), then pays the accrued protocol and liquidity shares.
  // ---------------------------------------------------------------------------
  /** docker-compose passes unset variables as empty strings; treat those as unset. */
  const envOr = (name: string, fallback: string): string => process.env[name]?.trim() || fallback;

  // Limit, take-profit and stop-loss orders need a quick reaction; each cycle only simulates.
  const LIMIT_ORDER_KEEPER_INTERVAL_MS = Number(envOr('LIMIT_ORDER_KEEPER_INTERVAL_MS', '15000'));
  // A finished curve cannot trade until it graduates, so check often; each check is one read per curve.
  const GRADUATION_KEEPER_INTERVAL_MS = Number(envOr('GRADUATION_KEEPER_INTERVAL_MS', '30000'));
  const BUYBACK_KEEPER_INTERVAL_MS = Number(
    envOr('BUYBACK_KEEPER_INTERVAL_MS', String(10 * 60_000)),
  );

  function startBuybackKeepers(): void {
    if (process.env.NODE_ENV === 'test') return;
    // A Docker secret (KEEPER_PRIVATE_KEY_FILE) keeps the key out of the container environment.
    let key: string | undefined;
    try {
      key = readSecret('KEEPER_PRIVATE_KEY');
    } catch (err) {
      logger.error('[Keeper] key not loaded; keepers stay off', {
        error: { name: 'KeeperKeyError', message: (err as Error).message },
      });
      return;
    }
    if (!key) return;
    const account = privateKeyToAccount((key.startsWith('0x') ? key : `0x${key}`) as Hex);
    for (const { network, client } of chainRegistry.getAllChains()) {
      const walletClient = createWalletClient({
        account,
        chain: client.chain,
        transport: rpcTransport(network, 30_000),
      });
      const keeper = new V4BuybackKeeperService(
        client,
        walletClient,
        repository,
        network,
        // The keeper never spends more on gas than it moves (KEEPER_MIN_QUOTE_<SLUG>).
        network.keeper.minQuote,
      );
      const limitKeeper = new LimitOrderKeeperService(
        client,
        walletClient,
        repository,
        network,
        nativeWeiPerQuoteUnit(network),
      );
      const graduationKeeper = new GraduationKeeperService(
        client,
        walletClient,
        repository,
        network,
      );
      // One wallet, several loops: run them one at a time so their transactions never share a nonce.
      let queue: Promise<unknown> = Promise.resolve();
      const exclusive = <T>(job: () => Promise<T>): Promise<T> => {
        const run = queue.then(job, job);
        queue = run.catch(() => undefined);
        return run;
      };
      const tick = (): void => {
        setTimeout(async () => {
          try {
            const executed = (await exclusive(() => keeper.runOnce())).filter((r) => r.executed);
            if (executed.length > 0) {
              logger.info(
                `[BuybackKeeper:${network.name}] executed ${executed.length} transaction(s)`,
                {
                  actions: executed.map((r) => r.action ?? 'buyback'),
                },
              );
            }
          } catch (e) {
            logger.warn(`[BuybackKeeper:${network.name}] cycle failed`, {
              error: { name: (e as Error).name, message: (e as Error).message },
            });
          }
          tick();
        }, BUYBACK_KEEPER_INTERVAL_MS);
      };
      tick();
      const limitTick = (): void => {
        setTimeout(async () => {
          try {
            const results = await exclusive(() => limitKeeper.runOnce());
            if (results.some((r) => r.reason === RATE_LIMITED)) {
              logger.warn(`[LimitOrderKeeper:${network.name}] RPC rate-limited; cycle cut short`);
            }
            const filled = results.filter((r) => r.executed);
            if (filled.length > 0) {
              logger.info(`[LimitOrderKeeper:${network.name}] filled ${filled.length} order(s)`, {
                orders: filled.map((r) => r.key),
              });
            }
          } catch (e) {
            logger.warn(`[LimitOrderKeeper:${network.name}] cycle failed`, {
              error: { name: (e as Error).name, message: (e as Error).message },
            });
          }
          limitTick();
        }, LIMIT_ORDER_KEEPER_INTERVAL_MS);
      };
      limitTick();
      const graduationTick = (): void => {
        setTimeout(async () => {
          try {
            const done = (await exclusive(() => graduationKeeper.runOnce())).filter(
              (r) => r.executed,
            );
            if (done.length > 0) {
              logger.info(`[GraduationKeeper:${network.name}] graduated ${done.length} token(s)`, {
                tokens: done.map((r) => r.token),
              });
            }
          } catch (e) {
            logger.warn(`[GraduationKeeper:${network.name}] cycle failed`, {
              error: { name: (e as Error).name, message: (e as Error).message },
            });
          }
          graduationTick();
        }, GRADUATION_KEEPER_INTERVAL_MS);
      };
      graduationTick();
    }
  }
  startBuybackKeepers();

  // Price / market-cap alerts: check open alerts against the latest indexed market data and mark
  // the reached ones triggered, which the clients poll. DB reads only, so a plain interval is fine.
  {
    const intervalMs = Number(process.env.ALERT_CHECK_INTERVAL_MS?.trim() || 30_000);
    const pushSender = new PushSender(repository, {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
      subject: process.env.VAPID_SUBJECT,
    });
    if (pushSender.enabled) logger.info('[AlertChecker] web push enabled');
    const checker = new CheckAlertsService(repository, (alert) => pushSender.notifyAlert(alert));
    setInterval(async () => {
      try {
        const fired = await checker.runOnce();
        if (fired > 0) logger.info(`[AlertChecker] ${fired} alert(s) triggered`);
      } catch (e) {
        logger.warn('[AlertChecker] cycle failed', {
          error: { name: (e as Error).name, message: (e as Error).message },
        });
      }
    }, intervalMs);
  }

  startTelegramBot();

  // Source verification: publishes each launched token and curve on Sourcify, which the Blockscout
  // explorers import. Needs no key; SOURCE_VERIFY_INTERVAL_MS=0 disables it.
  const SOURCE_VERIFY_INTERVAL_MS = Number(envOr('SOURCE_VERIFY_INTERVAL_MS', String(5 * 60_000)));
  if (SOURCE_VERIFY_INTERVAL_MS > 0 && process.env.NODE_ENV !== 'test') {
    const sourceVerifier = new SourceVerifyKeeperService(
      repository,
      fetch,
      envOr('SOURCIFY_URL', 'https://sourcify.dev/server'),
    );
    const sourceVerifyTick = (): void => {
      setTimeout(async () => {
        try {
          const results = await sourceVerifier.runOnce();
          const submitted = results.filter((r) => r.status === 'submitted');
          const failed = results.filter((r) => r.status === 'failed');
          if (submitted.length > 0) {
            logger.info(`[SourceVerify] submitted ${submitted.length} contract(s) to Sourcify`, {
              contracts: submitted.map((r) => `${r.chainId}:${r.address}`),
            });
          }
          if (failed.length > 0) {
            logger.warn(`[SourceVerify] ${failed.length} contract(s) not verified`, {
              contracts: failed.map((r) => `${r.chainId}:${r.address} ${r.reason ?? ''}`),
            });
          }
        } catch (e) {
          logger.warn('[SourceVerify] cycle failed', {
            error: { name: (e as Error).name, message: (e as Error).message },
          });
        }
        sourceVerifyTick();
      }, SOURCE_VERIFY_INTERVAL_MS);
    };
    sourceVerifyTick();
  }

  // Market data refresh: list endpoints read stored rows, which otherwise change only on a trade or
  // a token page visit. USD values follow the quote price and 24h volume ages out, so rows older than
  // MARKET_DATA_MAX_AGE_MS are recomputed from chain, oldest first, a batch per interval.
  const MARKET_DATA_MAX_AGE_MS = Number(process.env.MARKET_DATA_MAX_AGE_MS || 5 * 60_000);
  const MARKET_DATA_BATCH = Number(process.env.MARKET_DATA_BATCH || 25);
  if (process.env.NODE_ENV !== 'test' && repository.findStaleMarketData) {
    let refreshing = false;
    setInterval(async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const stale = await repository.findStaleMarketData!(
          Date.now() - MARKET_DATA_MAX_AGE_MS,
          MARKET_DATA_BATCH,
        );
        for (const address of stale) {
          try {
            await getTokenByAddressUseCase.execute(address);
          } catch {
            // RPC hiccup: the row stays stale and is retried next interval.
          }
        }
      } finally {
        refreshing = false;
      }
    }, 60_000).unref();
  }

  // DR-04: daily hot backups of the SQLite database (DB_BACKUP_INTERVAL_MS=0 disables).
  const DB_BACKUP_INTERVAL_MS = Number(envOr('DB_BACKUP_INTERVAL_MS', String(24 * 60 * 60_000)));
  const DB_BACKUP_KEEP = Number(envOr('DB_BACKUP_KEEP', '7'));
  if (DB_BACKUP_INTERVAL_MS > 0 && process.env.NODE_ENV !== 'test') {
    // GT-05: an encrypted copy of each backup also goes to R2 when BACKUP_S3_* is configured.
    let offsite: OffsiteBackup | null = null;
    try {
      offsite = offsiteBackupFromEnv();
      if (!offsite)
        logger.warn('[SQLite] off-site backup not configured; backups stay on this disk');
    } catch (e) {
      logger.error('[SQLite] off-site backup disabled', {
        error: { name: (e as Error).name, message: (e as Error).message },
      });
    }
    setInterval(async () => {
      try {
        const file = repository.backup(DB_BACKUP_KEEP);
        if (!file) return;
        logger.info(`[SQLite] backup written to ${file}`);
        if (offsite) {
          const objectKey = await shipBackup(file, offsite);
          logger.info(`[SQLite] off-site backup uploaded as ${objectKey}`);
        }
      } catch (e) {
        logger.error('[SQLite] backup failed', {
          error: { name: (e as Error).name, message: (e as Error).message },
        });
      }
    }, DB_BACKUP_INTERVAL_MS).unref();
  }
}

/**
 * goton's Telegram bot: $GOTON buy alerts and new launches in the community group, and /price,
 * /ca, /community and /help. Off unless TELEGRAM_BOT_TOKEN (or _FILE) and TELEGRAM_CHAT_ID are set.
 */
function startTelegramBot(): void {
  if (process.env.NODE_ENV === 'test') return;
  const token = readSecret('TELEGRAM_BOT_TOKEN');
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return;
  const thread = (name: string) => {
    const n = Number(process.env[name]?.trim());
    return Number.isInteger(n) && n > 0 ? n : undefined;
  };
  const bot = new TelegramBotService(
    {
      client: new TelegramApiClient(token),
      networks: CHAINS.map((n) => ({
        chainId: n.chainId,
        name: n.name,
        quoteSymbol: n.nativeCurrency.symbol,
        explorerUrl: n.blockExplorer,
        officialToken: n.contracts.officialToken,
        officialTokenRole: n.contracts.officialTokenRole,
      })),
      getTrades: (address, limit) => repository.getTrades(address, limit),
      getTradesSince: (sinceMs) => repository.getTradesSince(sinceMs),
      getRecentTokens: async (limit) =>
        (await repository.findAll(limit)).map((t) => ({
          address: t.address,
          symbol: t.symbol,
          chainId: t.chainId,
          createdAt: t.createdAt,
        })),
      claimDigest: async (day) =>
        (await cache.increment(`telegram:digest:${day}`, 26 * 60 * 60 * 1000)) === 1,
      getToken: async (address) => {
        const detail = await getTokenByAddressUseCase.execute(address);
        if (!detail) return null;
        return {
          name: detail.token.name,
          symbol: detail.token.symbol,
          chainId: detail.token.chainId,
          creator: detail.token.deployer,
          priceUsd: detail.marketData.priceUsd,
          marketCapUsd: detail.marketData.marketCapUsd,
          volume24hUsd: detail.marketData.volume24hUsd,
          graduationProgress: detail.marketData.graduationProgress,
          isGraduated: detail.marketData.isGraduated ?? detail.token.isGraduated,
        };
      },
      tracks: repository.telegramTracks,
      logger,
    },
    {
      chatId,
      buysThreadId: thread('TELEGRAM_BUYS_THREAD_ID'),
      launchesThreadId: thread('TELEGRAM_LAUNCHES_THREAD_ID'),
      minBuyUsd: Number(process.env.TELEGRAM_BUY_MIN_USD?.trim() || 10),
      digestHourEt: digestHour(process.env.TELEGRAM_DIGEST_HOUR_ET),
      appUrl: siteUrls.appUrl,
      docsUrl: siteUrls.docsUrl,
      miniAppUrl:
        process.env.TELEGRAM_MINI_APP?.trim() === 'off'
          ? undefined
          : `${siteUrls.appUrl.replace(/\/$/, '')}/tg`,
    },
  );
  logger.info('[Telegram] bot enabled');
  bot.setupMiniApp().catch((e: Error) =>
    logger.warn('[Telegram] mini app menu button failed', {
      error: { name: e.name, message: e.message },
    }),
  );

  const buysEveryMs = 15_000;
  const checkBuys = async () => {
    try {
      await bot.checkBuys();
    } catch (e) {
      logger.warn('[Telegram] buy check failed', {
        error: { name: (e as Error).name, message: (e as Error).message },
      });
    }
    setTimeout(checkBuys, buysEveryMs);
  };
  void checkBuys();

  // Groups that track a goton token with /track: their buys every 20 s, graduation milestones
  // (also for the main $GOTON) every minute.
  const checkTracked = async () => {
    try {
      await bot.checkTrackedBuys();
    } catch (e) {
      logger.warn('[Telegram] tracked buy check failed', {
        error: { name: (e as Error).name, message: (e as Error).message },
      });
    }
    setTimeout(checkTracked, 20_000);
  };
  void checkTracked();
  const checkMilestones = () =>
    bot.checkMilestones().catch((e: Error) =>
      logger.warn('[Telegram] milestone check failed', {
        error: { name: e.name, message: e.message },
      }),
    );
  setInterval(checkMilestones, 60_000);
  void checkMilestones();

  // The daily digest: checked every five minutes, posted once at the configured ET hour.
  const checkDigest = () =>
    bot.maybeSendDigest().catch((e: Error) =>
      logger.warn('[Telegram] daily digest failed', {
        error: { name: e.name, message: e.message },
      }),
    );
  setInterval(checkDigest, 5 * 60_000);
  void checkDigest();

  // New discussion topics on goton.fun/community.
  communityService.onTopicCreated((topic) => {
    const author = topic.author.handle
      ? `@${topic.author.handle}`
      : `${topic.author.address.slice(0, 6)}...${topic.author.address.slice(-4)}`;
    bot.announceTopic({ id: topic.id, title: topic.title, author }).catch((e: Error) =>
      logger.warn('[Telegram] topic announcement failed', {
        error: { name: e.name, message: e.message },
      }),
    );
  });

  subscribeLaunchEvents((event) => {
    if (event.type !== 'launch') return;
    bot.announceLaunch(event.address, event.chainId).catch((e: Error) =>
      logger.warn('[Telegram] launch announcement failed', {
        error: { name: e.name, message: e.message },
      }),
    );
  });

  // Commands: long polling (no webhook, so nothing has to reach the server from Telegram).
  let backoffMs = 1_000;
  const pollCommands = async () => {
    try {
      await bot.pollCommands();
      backoffMs = 1_000;
      setTimeout(pollCommands, 0);
    } catch (e) {
      logger.warn('[Telegram] command poll failed', {
        error: { name: (e as Error).name, message: (e as Error).message },
      });
      setTimeout(pollCommands, backoffMs);
      backoffMs = Math.min(backoffMs * 2, 60_000);
    }
  };
  void pollCommands();
}

/** TELEGRAM_DIGEST_HOUR_ET: 0-23 (default 10, 10 am ET); "off" disables the digest. */
function digestHour(raw: string | undefined): number | null {
  const value = raw?.trim().toLowerCase();
  if (value === 'off') return null;
  const hour = Number(value || 10);
  return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 10;
}
