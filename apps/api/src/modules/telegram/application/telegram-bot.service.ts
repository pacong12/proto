import type { TradeEventEntity } from '@goton/shared-types';
import {
  buyAlert,
  caReply,
  communityReply,
  helpReply,
  launchAnnouncement,
  parseCommand,
  priceReply,
  type TokenSnapshot,
} from '../domain/telegram-messages';

/** Sends and receives Telegram Bot API messages. */
export interface TelegramClientPort {
  sendMessage(chatId: string, html: string, threadId?: number): Promise<void>;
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
          this.officialTokens().map((n) => ({ chainName: n.name, address: n.officialToken })),
          this.config.docsUrl,
        );
      case 'community':
        return communityReply(this.config.appUrl);
      case 'help':
      case 'start':
        return helpReply();
    }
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
      await this.deps.client.sendMessage(chatId, html, message.message_thread_id);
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
