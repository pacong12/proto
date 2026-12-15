import type { TradeEventEntity } from '@goton/shared-types';
import {
  buyAlert,
  caReply,
  commandArgument,
  communityReply,
  dailyDigest,
  GRADUATION_MILESTONES,
  GROUP_TRACKING_COMMANDS,
  helpReply,
  launchAnnouncement,
  milestoneAlert,
  parseCommand,
  priceReply,
  tokenReply,
  topicAnnouncement,
  trackReply,
  type BotCommand,
  type TokenSnapshot,
  type TrackResult,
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
  /** A member's status in a chat ('creator', 'administrator', 'member', ...). */
  getChatMemberStatus?(chatId: string, userId: number): Promise<string>;
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    chat: { id: number; type: string };
    from?: { id: number };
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
  /** Share of the way to graduation, 0-1, for tokens that graduate. */
  graduationProgress?: number;
  isGraduated?: boolean;
}

/** A group that asked for a goton token's buy alerts with /track. */
export interface TelegramTrack {
  chatId: string;
  token: `0x${string}`;
  threadId?: number;
  minUsd: number;
  /** Telegram user id of the admin who added it. */
  addedBy: string;
  createdAt: number;
}

export interface TelegramTrackStorePort {
  addTrack(track: TelegramTrack): Promise<void>;
  removeTrack(chatId: string, token: string): Promise<boolean>;
  /** Drops every track of a chat the bot can no longer post to. */
  removeChat(chatId: string): Promise<void>;
  listTracks(chatId?: string): Promise<TelegramTrack[]>;
  getMilestone(token: string): Promise<number | null>;
  setMilestone(token: string, milestone: number, at: number): Promise<void>;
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
  /** Groups tracking goton tokens; unset turns /track off. */
  tracks?: TelegramTrackStorePort;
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
/** Tokens one group may track. */
export const MAX_TRACKS_PER_CHAT = 5;
/** Buys below this USD value are not posted in a tracking group unless it sets its own minimum. */
export const DEFAULT_TRACK_MIN_USD = 5;
/** Telegram errors meaning the bot can no longer post to a chat. */
const GONE =
  /chat not found|bot was kicked|not a member|have no rights|bot is not a member|group chat was upgraded/i;

/**
 * goton's Telegram bot: announces $GOTON buys and new launches in the community group, and
 * answers /price, /ca, /community and /help. It only reads goton's own data; it holds no keys
 * and sends no transactions.
 */
export class TelegramBotService {
  private readonly seen = new Map<string, Set<string>>();
  private primed = false;
  /** Trade ids seen per tracked token; a token's first fetch only primes it. */
  private readonly trackedSeen = new Map<string, Set<string>>();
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

  /**
   * Posts new buys of tracked tokens in the groups that track them. A token's first fetch only
   * records its trades, so adding a track or restarting never replays old buys.
   */
  async checkTrackedBuys(): Promise<number> {
    const tracks = (await this.deps.tracks?.listTracks()) ?? [];
    const byToken = new Map<string, TelegramTrack[]>();
    for (const t of tracks) {
      const key = t.token.toLowerCase();
      byToken.set(key, [...(byToken.get(key) ?? []), t]);
    }
    let sent = 0;
    for (const [token, list] of byToken) {
      let trades: TradeEventEntity[];
      try {
        trades = await this.deps.getTrades(token as `0x${string}`, 30);
      } catch {
        continue;
      }
      const known = this.trackedSeen.get(token);
      const seen = known ?? new Set<string>();
      const fresh = trades.filter((t) => !seen.has(t.id)).reverse();
      for (const trade of fresh) seen.add(trade.id);
      if (seen.size > SEEN_LIMIT) {
        const keep = [...seen].slice(-SEEN_LIMIT);
        seen.clear();
        keep.forEach((id) => seen.add(id));
      }
      this.trackedSeen.set(token, seen);
      if (!known) continue;
      const buys = fresh.filter((t) => t.isBuy);
      if (buys.length === 0) continue;
      const info = await this.deps.getToken(token as `0x${string}`);
      if (!info) continue;
      const net = this.network(info.chainId);
      const snapshot: TokenSnapshot = {
        address: token,
        name: info.name,
        symbol: info.symbol,
        chainName: net?.name ?? 'goton',
        priceUsd: info.priceUsd,
        marketCapUsd: info.marketCapUsd,
        volume24hUsd: info.volume24hUsd,
      };
      for (const trade of buys) {
        const tokenAmount = Number(trade.tokenAmount);
        const valueUsd = tokenAmount * trade.priceUsd;
        const html = buyAlert(
          {
            token: snapshot,
            tokenAmount,
            quoteAmount: Number(trade.wethAmount),
            quoteSymbol: net?.quoteSymbol ?? '',
            valueUsd,
            buyer: trade.trader,
            txUrl: `${(net?.explorerUrl ?? '').replace(/\/$/, '')}/tx/${trade.transactionHash}`,
          },
          this.config.appUrl,
        );
        for (const track of list) {
          if (!(valueUsd >= track.minUsd)) continue;
          if (await this.sendToTrack(track, html)) sent++;
        }
      }
    }
    return sent;
  }

  /**
   * Announces graduation milestones (50%, 80%, 90%, graduated) of tracked tokens and the main
   * $GOTON: in the groups tracking them, and from 80% on in goton's community group. A token's
   * first reading is recorded without an announcement.
   */
  async checkMilestones(): Promise<number> {
    const store = this.deps.tracks;
    if (!store) return 0;
    const tracks = await store.listTracks();
    const tokens = new Set<string>(tracks.map((t) => t.token.toLowerCase()));
    for (const n of this.officialTokens()) {
      if (n.officialTokenRole === 'main') tokens.add(n.officialToken.toLowerCase());
    }
    let sent = 0;
    for (const token of tokens) {
      const info = await this.deps.getToken(token as `0x${string}`);
      if (!info || info.graduationProgress === undefined) continue;
      const pct = info.isGraduated ? 100 : Math.floor(info.graduationProgress * 100);
      const reached = [...GRADUATION_MILESTONES].reverse().find((m) => pct >= m) ?? 0;
      const last = await store.getMilestone(token);
      if (last === null || reached <= last) {
        if (last === null) await store.setMilestone(token, reached, this.now());
        continue;
      }
      await store.setMilestone(token, reached, this.now());
      const html = milestoneAlert(
        {
          address: token,
          symbol: info.symbol,
          chainName: this.network(info.chainId)?.name ?? 'goton',
          milestone: reached,
          marketCapUsd: info.marketCapUsd,
        },
        this.config.appUrl,
      );
      for (const track of tracks.filter((t) => t.token.toLowerCase() === token)) {
        if (await this.sendToTrack(track, html)) sent++;
      }
      if (reached >= 80) {
        await this.send(html, this.config.launchesThreadId);
        sent++;
      }
    }
    return sent;
  }

  /** Handles /track, /untrack and /tracking; only group admins may change tracks. */
  async handleTrackCommand(
    command: BotCommand,
    text: string,
    chat: { id: string; type: string },
    threadId: number | undefined,
    fromId: number | undefined,
  ): Promise<string> {
    const store = this.deps.tracks;
    const result = await (async (): Promise<TrackResult> => {
      if (!store || (chat.type !== 'group' && chat.type !== 'supergroup')) {
        return { kind: 'group-only' };
      }
      if (command === 'tracking') {
        const list = await store.listTracks(chat.id);
        const tokens = [];
        for (const t of list) {
          const info = await this.deps.getToken(t.token);
          tokens.push({ symbol: info?.symbol ?? '?', address: t.token, minUsd: t.minUsd });
        }
        return { kind: 'list', tokens };
      }
      if (!(await this.isAdmin(chat.id, fromId))) return { kind: 'not-admin' };
      const parts = text.trim().split(/\s+/);
      const address = parts[1];
      if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) return { kind: 'usage' };
      if (command === 'untrack') {
        return (await store.removeTrack(chat.id, address))
          ? { kind: 'removed', address: address.toLowerCase() }
          : { kind: 'not-tracked' };
      }
      const info = await this.deps.getToken(address as `0x${string}`);
      if (!info) return { kind: 'not-found' };
      const existing = await store.listTracks(chat.id);
      const already = existing.some((t) => t.token.toLowerCase() === address.toLowerCase());
      if (!already && existing.length >= MAX_TRACKS_PER_CHAT) {
        return { kind: 'limit', max: MAX_TRACKS_PER_CHAT };
      }
      const min = Number(parts[2]);
      const minUsd =
        Number.isFinite(min) && min >= 0 && min <= 1_000_000 ? min : DEFAULT_TRACK_MIN_USD;
      await store.addTrack({
        chatId: chat.id,
        token: address.toLowerCase() as `0x${string}`,
        threadId,
        minUsd,
        addedBy: String(fromId ?? ''),
        createdAt: this.now(),
      });
      return {
        kind: 'added',
        symbol: info.symbol,
        chainName: this.network(info.chainId)?.name ?? 'goton',
        address: address.toLowerCase(),
        minUsd,
      };
    })();
    return trackReply(result, this.config.appUrl);
  }

  private async isAdmin(chatId: string, userId: number | undefined): Promise<boolean> {
    if (userId === undefined || !this.deps.client.getChatMemberStatus) return false;
    try {
      const status = await this.deps.client.getChatMemberStatus(chatId, userId);
      return status === 'creator' || status === 'administrator';
    } catch {
      return false;
    }
  }

  /** Posts to a tracking group; drops the group's tracks when the bot can no longer post there. */
  private async sendToTrack(track: TelegramTrack, html: string): Promise<boolean> {
    try {
      await this.deps.client.sendMessage(track.chatId, html, track.threadId);
      return true;
    } catch (e) {
      const message = (e as Error).message;
      if (GONE.test(message)) await this.deps.tracks?.removeChat(track.chatId);
      this.deps.logger.warn('[Telegram] tracked send failed', {
        error: { name: (e as Error).name, message },
      });
      return false;
    }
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
      case 'track':
      case 'untrack':
      case 'tracking':
        // Answered by handleTrackCommand, which needs the chat and the sender.
        return null;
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
      const command = parseCommand(message.text, this.username);
      if (command && GROUP_TRACKING_COMMANDS.includes(command)) {
        // /track works in any group (for its own token alerts) and explains itself in private.
        const html = await this.handleTrackCommand(
          command,
          message.text,
          { id: chatId, type: message.chat.type },
          message.message_thread_id,
          message.from?.id,
        );
        await this.deps.client
          .sendMessage(chatId, html, message.message_thread_id)
          .catch(() => undefined);
        continue;
      }
      // Other groups get only the tracking commands, so nobody can use the bot to spam elsewhere.
      if (!isGroup && message.chat.type !== 'private') continue;
      if (isGroup && this.now() - this.lastCommandAt < COMMAND_COOLDOWN_MS) continue;
      const html = await this.reply(message.text);
      if (!html) continue;
      if (isGroup) this.lastCommandAt = this.now();
      // Telegram allows mini app buttons in private chats only.
      const webApp =
        !isGroup && (command === 'start' || command === 'help') ? this.miniAppButton() : undefined;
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
