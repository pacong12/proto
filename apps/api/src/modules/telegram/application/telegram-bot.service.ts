import type { TradeEventEntity } from '@goton/shared-types';
import {
  buyAlert,
  caReply,
  commandArgument,
  communityReply,
  dailyDigest,
  helpReply,
  launchAnnouncement,
  parseCommand,
  priceReply,
  tokenReply,
  topicAnnouncement,
  type TokenSnapshot,
  type TopicSnapshot,
} from '../domain/telegram-messages';

/** A button that opens goton's Telegram Mini App. */
export interface MiniAppButton {
  text: string;
  /** HTTPS only; Telegram refuses anything else. */
  url: string;
}

/** Sends and receives Telegram Bot API messages. */
export interface TelegramClientPort {
  /** `webApp` adds a button under the message that opens the mini app (private chats only). */
  sendMessage(
    chatId: string,
    html: string,
    threadId?: number,
    webApp?: MiniAppButton,
  ): Promise<void>;
  /** Makes the menu button of every private chat with the bot open the mini app. */
  setMenuButton?(button: MiniAppButton): Promise<void>;
  /** Long-polls for updates after `offset`; returns them (possibly none). */
  getUpdates(offset: number, timeoutSec: number): Promise<TelegramUpdate[]>;
  /** The bot's username, for commands addressed as /price@bot. */
  getUsername(): Promise<string | undefined>;
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    chat: { id: number; type: string };
    message_thread_id?: number;
    text?: string;
  };
}

/** A network the bot reports on: its official token, names and explorer. */
export interface BotNetwork {
  chainId: number;
  name: string;
  quoteSymbol: string;
  explorerUrl: string;
  officialToken?: `0x${string}`;
  officialTokenRole?: 'main' | 'community';
}

export interface BotTokenInfo {
  name: string;
  symbol: string;
  chainId?: number;
  creator: string;
  priceUsd: number;
  marketCapUsd: number;
  volume24hUsd: number;
}

export interface TelegramBotDeps {
  client: TelegramClientPort;
  networks: BotNetwork[];
  getTrades(address: `0x${string}`, limit: number): Promise<TradeEventEntity[]>;
  getToken(address: `0x${string}`): Promise<BotTokenInfo | null>;
  /** Every trade since `sinceMs`, for the daily digest. */
  getTradesSince(sinceMs: number): Promise<TradeEventEntity[]>;
  /** The newest launched tokens, newest first. */
  getRecentTokens(
    limit: number,
  ): Promise<
    Array<{ address: `0x${string}`; symbol: string; chainId?: number; createdAt: number }>
  >;
  /**
   * Claims the right to send the digest for `key` (one day); true for the first caller only, so a
   * restart or a second instance never posts it twice.
   */
  claimDigest(key: string): Promise<boolean>;
  logger: { info(msg: string, ctx?: object): void; warn(msg: string, ctx?: object): void };
}

export interface TelegramBotConfig {
  /** The community group the bot posts to and answers in. */
  chatId: string;
  /** Forum topic for buy alerts and for launches; the group's main thread when unset. */
  buysThreadId?: number;
  launchesThreadId?: number;
  /** Buys below this USD value are not announced. */
  minBuyUsd: number;
  appUrl: string;
  docsUrl: string;
  /** Hour (0-23, US Eastern time) the daily digest is posted; null turns it off. */
  digestHourEt: number | null;
  /** The Telegram Mini App (goton.fun/tg); unset leaves the bot without mini app buttons. */
  miniAppUrl?: string;
}

/** Replies to commands in the group at most this often (anti-spam). */
const COMMAND_COOLDOWN_MS = 5_000;
/** Trade ids remembered per token, to never announce a buy twice. */
const SEEN_LIMIT = 500;

/**
 * goton's Telegram bot: announces $GOTON buys and new launches in the community group, and
 * answers /price, /ca, /community and /help. It only reads goton's own data; it holds no keys
 * and sends no transactions.
 */
export class TelegramBotService {
  private readonly seen = new Map<string, Set<string>>();
  private primed = false;
  private updateOffset = 0;
  private lastCommandAt = 0;
  private username: string | undefined;

  constructor(
    private readonly deps: TelegramBotDeps,
    private readonly config: TelegramBotConfig,
    private readonly now: () => number = Date.now,
  ) {}

  private miniAppButton(): MiniAppButton | undefined {
    const url = this.config.miniAppUrl;
    return url?.startsWith('https://') ? { text: 'Open goton', url } : undefined;
  }

  /**
   * Points the bot's menu button (private chats) at the mini app. Returns false when no mini app
   * is configured.
   */
  async setupMiniApp(): Promise<boolean> {
    const button = this.miniAppButton();
    if (!button || !this.deps.client.setMenuButton) return false;
    await this.deps.client.setMenuButton(button);
    return true;
  }

  private officialTokens() {
    return this.deps.networks.filter(
      (n): n is BotNetwork & { officialToken: `0x${string}` } => !!n.officialToken,
    );
  }

  private network(chainId?: number): BotNetwork | undefined {
    return this.deps.networks.find((n) => n.chainId === chainId);
  }

  private async snapshot(address: `0x${string}`, chainName: string): Promise<TokenSnapshot | null> {
    const info = await this.deps.getToken(address);
    if (!info) return null;
    return {
      address,
      name: info.name,
      symbol: info.symbol,
      chainName,
      priceUsd: info.priceUsd,
      marketCapUsd: info.marketCapUsd,
      volume24hUsd: info.volume24hUsd,
    };
  }

  /**
   * Announces new $GOTON buys. The first call only records the trades already there, so a
   * restart never replays old buys.
   */
  async checkBuys(): Promise<number> {
    let sent = 0;
    for (const net of this.officialTokens()) {
      const key = net.officialToken.toLowerCase();
      const seen = this.seen.get(key) ?? new Set<string>();
      this.seen.set(key, seen);
      let trades: TradeEventEntity[];
      try {
        trades = await this.deps.getTrades(net.officialToken, 30);
      } catch (e) {
        this.deps.logger.warn('[Telegram] trades unavailable', {
          error: { name: (e as Error).name, message: (e as Error).message },
        });
        continue;
      }
      const fresh = trades.filter((t) => !seen.has(t.id)).reverse();
      for (const trade of fresh) seen.add(trade.id);
      if (seen.size > SEEN_LIMIT) {
        const keep = [...seen].slice(-SEEN_LIMIT);
        seen.clear();
        keep.forEach((id) => seen.add(id));
      }
      if (!this.primed) continue;
      const buys = fresh.filter((t) => t.isBuy);
      if (buys.length === 0) continue;
      const token = await this.snapshot(net.officialToken, net.name);
      if (!token) continue;
      for (const trade of buys) {
        const tokenAmount = Number(trade.tokenAmount);
        const quoteAmount = Number(trade.wethAmount);
        const valueUsd = tokenAmount * trade.priceUsd;
        if (!(valueUsd >= this.config.minBuyUsd)) continue;
        const html = buyAlert(
          {
            token,
            tokenAmount,
            quoteAmount,
            quoteSymbol: net.quoteSymbol,
            valueUsd,
            buyer: trade.trader,
            txUrl: `${net.explorerUrl.replace(/\/$/, '')}/tx/${trade.transactionHash}`,
          },
          this.config.appUrl,
        );
        await this.send(html, this.config.buysThreadId);
        sent++;
      }
    }
    this.primed = true;
    return sent;
  }

  /** Announces a token launched on goton (from the indexer's launch feed). */
  async announceLaunch(address: `0x${string}`, chainId: number): Promise<void> {
    const info = await this.deps.getToken(address);
    if (!info) return;
    const net = this.network(info.chainId ?? chainId);
    await this.send(
      launchAnnouncement(
        {
          address,
          name: info.name,
          symbol: info.symbol,
          chainName: net?.name ?? 'goton',
          creator: info.creator,
        },
        this.config.appUrl,
      ),
      this.config.launchesThreadId,
    );
  }

  /** The reply to a command, or null when the text is not one of the bot's commands. */
  async reply(text: string): Promise<string | null> {
    const command = parseCommand(text, this.username);
    if (!command) return null;
    switch (command) {
      case 'price': {
        const tokens = (
          await Promise.all(
            this.officialTokens().map((n) => this.snapshot(n.officialToken, n.name)),
          )
        ).filter((t): t is TokenSnapshot => t !== null);
        return priceReply(tokens, this.config.appUrl);
      }
      case 'ca':
        return caReply(
          this.officialTokens().map((n) => ({
            chainName: n.name,
            address: n.officialToken,
            main: n.officialTokenRole === 'main',
          })),
          this.config.docsUrl,
        );
      case 'community':
        return communityReply(this.config.appUrl);
      case 'token': {
        const address = commandArgument(text);
        if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address))
          return tokenReply(null, this.config.appUrl);
        const info = await this.deps.getToken(address as `0x${string}`);
        if (!info) return tokenReply(null, this.config.appUrl);
        return tokenReply(
          {
            address,
            name: info.name,
            symbol: info.symbol,
            chainName: this.network(info.chainId)?.name ?? 'goton',
            priceUsd: info.priceUsd,
            marketCapUsd: info.marketCapUsd,
            volume24hUsd: info.volume24hUsd,
          },
          this.config.appUrl,
        );
      }
      case 'help':
      case 'start':
        return helpReply();
    }
  }

  /** Announces a new discussion topic on goton.fun/community in the group. */
  async announceTopic(topic: TopicSnapshot): Promise<void> {
    await this.send(topicAnnouncement(topic, this.config.appUrl));
  }

  /**
   * Posts the daily digest once, at the configured US Eastern hour. Called every few minutes;
   * returns true when it posted.
   */
  async maybeSendDigest(): Promise<boolean> {
    if (this.config.digestHourEt === null) return false;
    const now = this.now();
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23',
      })
        .formatToParts(new Date(now))
        .map((p) => [p.type, p.value]),
    );
    if (Number(parts.hour) !== this.config.digestHourEt) return false;
    if (!(await this.deps.claimDigest(`${parts.year}-${parts.month}-${parts.day}`))) return false;

    const since = now - 24 * 60 * 60 * 1000;
    const [trades, recent] = await Promise.all([
      this.deps.getTradesSince(since),
      this.deps.getRecentTokens(500),
    ]);
    const launches = recent.filter((t) => t.createdAt >= since);
    const byToken = new Map<string, number>();
    let volumeUsd = 0;
    for (const t of trades) {
      const usd = Number(t.tokenAmount) * t.priceUsd;
      if (!Number.isFinite(usd)) continue;
      volumeUsd += usd;
      const key = t.tokenAddress.toLowerCase();
      byToken.set(key, (byToken.get(key) ?? 0) + usd);
    }
    const topAddresses = [...byToken.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const top = [];
    for (const [address, usd] of topAddresses) {
      const info = await this.deps.getToken(address as `0x${string}`);
      if (!info) continue;
      top.push({
        symbol: info.symbol,
        address,
        chainName: this.network(info.chainId)?.name ?? 'goton',
        volumeUsd: usd,
      });
    }
    await this.send(
      dailyDigest(
        { launches: launches.length, volumeUsd, trades: trades.length, top },
        this.config.appUrl,
      ),
    );
    return true;
  }

  /**
   * One long-poll round: answers commands sent in the community group or in a private chat with
   * the bot. Messages from other groups are ignored, so nobody can use the bot to spam elsewhere.
   */
  async pollCommands(timeoutSec = 25): Promise<void> {
    this.username ??= await this.deps.client.getUsername();
    const updates = await this.deps.client.getUpdates(this.updateOffset, timeoutSec);
    for (const update of updates) {
      this.updateOffset = Math.max(this.updateOffset, update.update_id + 1);
      const message = update.message;
      if (!message?.text) continue;
      const chatId = String(message.chat.id);
      const isGroup = chatId === this.config.chatId;
      if (!isGroup && message.chat.type !== 'private') continue;
      if (isGroup && this.now() - this.lastCommandAt < COMMAND_COOLDOWN_MS) continue;
      const html = await this.reply(message.text);
      if (!html) continue;
      if (isGroup) this.lastCommandAt = this.now();
      // Telegram allows mini app buttons in private chats only.
      const command = isGroup ? null : parseCommand(message.text, this.username);
      const webApp = command === 'start' || command === 'help' ? this.miniAppButton() : undefined;
      await this.deps.client.sendMessage(chatId, html, message.message_thread_id, webApp);
    }
  }

  private async send(html: string, threadId?: number): Promise<void> {
    try {
      await this.deps.client.sendMessage(this.config.chatId, html, threadId);
    } catch (e) {
      this.deps.logger.warn('[Telegram] send failed', {
        error: { name: (e as Error).name, message: (e as Error).message },
      });
    }
  }
}
