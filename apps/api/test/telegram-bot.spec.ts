import { describe, expect, it } from 'vitest';
import type { TradeEventEntity } from '@goton/shared-types';
import {
  TelegramBotService,
  caReply,
  escapeHtml,
  formatUsd,
  parseCommand,
  type BotTokenInfo,
  type TelegramClientPort,
  type TelegramUpdate,
} from '../src/modules/telegram';

const GOTON = '0x9a71AE5c0068A258d0e38E10736a69e16Eb07d86' as const;
const CHAT = '-1001';
const MISSING = `0x${'9'.repeat(40)}`;

function trade(
  id: string,
  isBuy: boolean,
  tokenAmount: string,
  priceUsd: number,
): TradeEventEntity {
  return {
    id,
    tokenAddress: GOTON,
    poolAddress: GOTON,
    trader: `0x${'b'.repeat(40)}`,
    isBuy,
    tokenAmount,
    wethAmount: '5',
    priceUsd,
    blockNumber: 1n,
    transactionHash: `0x${'1'.repeat(64)}`,
    timestamp: 1,
  };
}

function setup(
  initial: TradeEventEntity[] = [],
  minBuyUsd = 10,
  digestHourEt: number | null = null,
  miniAppUrl?: string,
) {
  const sent: Array<{
    chatId: string;
    html: string;
    threadId?: number;
    webApp?: { text: string; url: string };
  }> = [];
  const menuButtons: Array<{ text: string; url: string }> = [];
  let trades = initial;
  let updates: TelegramUpdate[] = [];
  const client: TelegramClientPort = {
    sendMessage: async (chatId, html, threadId, webApp) => {
      sent.push({ chatId, html, threadId, webApp });
    },
    setMenuButton: async (button) => {
      menuButtons.push(button);
    },
    getUpdates: async () => {
      const out = updates;
      updates = [];
      return out;
    },
    getUsername: async () => 'goton_bot',
  };
  const info: BotTokenInfo = {
    name: 'GOTON <b>',
    symbol: 'GOTON',
    chainId: 5042,
    creator: `0x${'c'.repeat(40)}`,
    priceUsd: 0.0000025,
    marketCapUsd: 2509,
    volume24hUsd: 0,
  };
  let now = 1_000_000;
  const claimed = new Set<string>();
  const bot = new TelegramBotService(
    {
      client,
      networks: [
        {
          chainId: 5042,
          name: 'Arc',
          quoteSymbol: 'USDC',
          explorerUrl: 'https://explorer.arc.io/',
          officialToken: GOTON,
        },
        { chainId: 1, name: 'NoToken', quoteSymbol: 'ETH', explorerUrl: 'https://x' },
      ],
      getTrades: async () => trades,
      getToken: async (address) => (address.toLowerCase() === MISSING ? null : info),
      getTradesSince: async () => trades,
      getRecentTokens: async () => [
        { address: GOTON, symbol: 'GOTON', chainId: 5042, createdAt: now - 3_600_000 },
        { address: GOTON, symbol: 'OLD', chainId: 5042, createdAt: now - 3 * 86_400_000 },
      ],
      claimDigest: async (day) => {
        if (claimed.has(day)) return false;
        claimed.add(day);
        return true;
      },
      logger: { info: () => {}, warn: () => {} },
    },
    {
      chatId: CHAT,
      buysThreadId: 7,
      minBuyUsd,
      appUrl: 'https://goton.fun',
      docsUrl: 'https://docs.goton.fun',
      digestHourEt,
      miniAppUrl,
    },
    () => now,
  );
  return {
    bot,
    sent,
    menuButtons,
    setTrades: (t: TradeEventEntity[]) => (trades = t),
    push: (u: TelegramUpdate[]) => (updates = u),
    advance: (ms: number) => (now += ms),
    setNow: (ms: number) => (now = ms),
  };
}

describe('telegram messages', () => {
  it('escapes HTML from token names', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href="x"&gt;&amp;&lt;/a&gt;');
  });

  it('formats USD at any size', () => {
    expect(formatUsd(2_509)).toBe('$2.5K');
    expect(formatUsd(1_234_567)).toBe('$1.23M');
    expect(formatUsd(12.345)).toBe('$12.35');
    expect(formatUsd(0.0000025)).toBe('$0.00000250');
    expect(formatUsd(0)).toBe('$0');
  });

  it('lists the main $GOTON before the community tokens in /ca', () => {
    const html = caReply(
      [
        { chainName: 'Arc', address: '0xaaa', main: false },
        { chainName: 'Robinhood Chain', address: '0xbbb', main: true },
      ],
      'https://docs.goton.fun',
    );
    expect(html.indexOf('Main $GOTON')).toBeLessThan(html.indexOf('Robinhood Chain'));
    expect(html.indexOf('Robinhood Chain')).toBeLessThan(html.indexOf('community tokens'));
    expect(html.indexOf('community tokens')).toBeLessThan(html.indexOf('Arc'));
    expect(html).toContain('2% trade tax');
  });

  it('parses commands, ignoring those addressed to other bots', () => {
    expect(parseCommand('/price', 'goton_bot')).toBe('price');
    expect(parseCommand('/ca@goton_bot please', 'goton_bot')).toBe('ca');
    expect(parseCommand('/price@other_bot', 'goton_bot')).toBeNull();
    expect(parseCommand('/unknown')).toBeNull();
    expect(parseCommand('gm /price')).toBeNull();
  });
});

describe('telegram bot', () => {
  it('does not replay old buys after a restart, then announces new ones', async () => {
    const t = setup([trade('a', true, '1000000', 0.0001)]);
    expect(await t.bot.checkBuys()).toBe(0);
    t.setTrades([
      trade('c', true, '2000000', 0.0001),
      trade('b', false, '9000000', 0.0001),
      trade('a', true, '1000000', 0.0001),
    ]);
    expect(await t.bot.checkBuys()).toBe(1);
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).toMatchObject({ chatId: CHAT, threadId: 7 });
    expect(t.sent[0].html).toContain('GOTON buy');
    expect(t.sent[0].html).toContain('$200.00');
    expect(t.sent[0].html).toContain(`https://explorer.arc.io/tx/0x${'1'.repeat(64)}`);
    // The same trades again: nothing new.
    expect(await t.bot.checkBuys()).toBe(0);
  });

  it('skips buys below the minimum value', async () => {
    const t = setup([], 10);
    await t.bot.checkBuys();
    t.setTrades([trade('small', true, '1000', 0.0001)]);
    expect(await t.bot.checkBuys()).toBe(0);
  });

  it('announces launches with escaped names and a disclaimer', async () => {
    const t = setup();
    await t.bot.announceLaunch(GOTON, 5042);
    expect(t.sent[0].html).toContain('New launch on Arc');
    expect(t.sent[0].html).toContain('GOTON &lt;b&gt;');
    expect(t.sent[0].html).toContain('not an endorsement');
  });

  it('answers commands in the group and in private chats only, with a group cooldown', async () => {
    const t = setup();
    t.push([
      { update_id: 1, message: { chat: { id: -1001, type: 'supergroup' }, text: '/ca' } },
      { update_id: 2, message: { chat: { id: -999, type: 'group' }, text: '/ca' } },
      { update_id: 3, message: { chat: { id: 42, type: 'private' }, text: '/help' } },
      { update_id: 4, message: { chat: { id: -1001, type: 'supergroup' }, text: '/price' } },
    ]);
    await t.bot.pollCommands(0);
    expect(t.sent.map((s) => s.chatId)).toEqual([CHAT, '42']);
    expect(t.sent[0].html).toContain(GOTON);
    expect(t.sent[0].html).not.toContain('NoToken');
    t.advance(6_000);
    t.push([
      { update_id: 5, message: { chat: { id: -1001, type: 'supergroup' }, text: '/price' } },
    ]);
    await t.bot.pollCommands(0);
    expect(t.sent.at(-1)?.html).toContain('$GOTON price');
  });

  it('opens the mini app from the menu button and from /start in private chats only', async () => {
    const t = setup([], 10, null, 'https://goton.fun/tg');
    expect(await t.bot.setupMiniApp()).toBe(true);
    expect(t.menuButtons).toEqual([{ text: 'Open goton', url: 'https://goton.fun/tg' }]);
    t.push([
      { update_id: 1, message: { chat: { id: 42, type: 'private' }, text: '/start' } },
      { update_id: 2, message: { chat: { id: 42, type: 'private' }, text: '/price' } },
      { update_id: 3, message: { chat: { id: -1001, type: 'supergroup' }, text: '/help' } },
    ]);
    await t.bot.pollCommands(0);
    expect(t.sent.map((s) => s.webApp?.url)).toEqual([
      'https://goton.fun/tg',
      undefined,
      undefined,
    ]);
  });

  it('leaves the mini app out when it is not configured or not HTTPS', async () => {
    expect(await setup().bot.setupMiniApp()).toBe(false);
    const t = setup([], 10, null, 'http://localhost:5173/tg');
    expect(await t.bot.setupMiniApp()).toBe(false);
    t.push([{ update_id: 1, message: { chat: { id: 42, type: 'private' }, text: '/start' } }]);
    await t.bot.pollCommands(0);
    expect(t.sent[0].webApp).toBeUndefined();
  });

  it('looks up any goton token with /token, and refuses bad input', async () => {
    const t = setup();
    expect(await t.bot.reply(`/token ${GOTON}`)).toContain('MC: $2.5K');
    expect(await t.bot.reply(`/token ${MISSING}`)).toContain('Not a token launched on goton');
    expect(await t.bot.reply('/token hello')).toContain('Not a token launched on goton');
    expect(await t.bot.reply('/token')).toContain('Not a token launched on goton');
  });

  it('announces new discussion topics with an escaped title', async () => {
    const t = setup();
    await t.bot.announceTopic({ id: 3, title: 'Fees <b>question</b>', author: '@alice' });
    expect(t.sent[0].html).toContain('New discussion on goton');
    expect(t.sent[0].html).toContain('Fees &lt;b&gt;question&lt;/b&gt;');
    expect(t.sent[0].html).toContain('https://goton.fun/community/t/3');
  });

  it('posts the daily digest once, at the configured Eastern hour', async () => {
    const t = setup(
      [trade('a', true, '1000000', 0.0001), trade('b', false, '500000', 0.0001)],
      10,
      10,
    );
    // 2026-12-12 14:30 UTC is 09:30 in New York (EST): too early.
    t.setNow(Date.UTC(2026, 11, 12, 14, 30));
    expect(await t.bot.maybeSendDigest()).toBe(false);
    // 15:10 UTC is 10:10 EST: post, then never again that day.
    t.setNow(Date.UTC(2026, 11, 12, 15, 10));
    expect(await t.bot.maybeSendDigest()).toBe(true);
    t.setNow(Date.UTC(2026, 11, 12, 15, 40));
    expect(await t.bot.maybeSendDigest()).toBe(false);
    const html = t.sent[0].html;
    expect(html).toContain('New launches: 1');
    expect(html).toContain('Trades: 2 · Volume: $150.00');
    expect(html).toContain('1. <a href="https://goton.fun/token/0x9a71');
  });

  it('never posts the digest when it is turned off', async () => {
    const t = setup([], 10, null);
    t.setNow(Date.UTC(2026, 11, 12, 15, 10));
    expect(await t.bot.maybeSendDigest()).toBe(false);
  });
});
