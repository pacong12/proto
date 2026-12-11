import { describe, expect, it } from 'vitest';
import type { TradeEventEntity } from '@goton/shared-types';
import {
  TelegramBotService,
  escapeHtml,
  formatUsd,
  parseCommand,
  type BotTokenInfo,
  type TelegramClientPort,
  type TelegramUpdate,
} from '../src/modules/telegram';

const GOTON = '0x9a71AE5c0068A258d0e38E10736a69e16Eb07d86' as const;
const CHAT = '-1001';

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

function setup(initial: TradeEventEntity[] = [], minBuyUsd = 10) {
  const sent: Array<{ chatId: string; html: string; threadId?: number }> = [];
  let trades = initial;
  let updates: TelegramUpdate[] = [];
  const client: TelegramClientPort = {
    sendMessage: async (chatId, html, threadId) => {
      sent.push({ chatId, html, threadId });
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
      getToken: async () => info,
      logger: { info: () => {}, warn: () => {} },
    },
    {
      chatId: CHAT,
      buysThreadId: 7,
      minBuyUsd,
      appUrl: 'https://goton.fun',
      docsUrl: 'https://docs.goton.fun',
    },
    () => now,
  );
  return {
    bot,
    sent,
    setTrades: (t: TradeEventEntity[]) => (trades = t),
    push: (u: TelegramUpdate[]) => (updates = u),
    advance: (ms: number) => (now += ms),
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
});
