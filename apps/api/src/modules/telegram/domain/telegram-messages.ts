/**
 * Texts the goton Telegram bot sends, in Telegram's HTML parse mode. Every value that comes from
 * users or the chain (token names, symbols) is escaped: a token named `<a href=...>` must not
 * become a link in the group.
 */

export interface TokenSnapshot {
  address: string;
  name: string;
  symbol: string;
  chainName: string;
  priceUsd: number;
  marketCapUsd: number;
  volume24hUsd: number;
}

export interface BuySnapshot {
  token: TokenSnapshot;
  tokenAmount: number;
  quoteAmount: number;
  quoteSymbol: string;
  valueUsd: number;
  buyer: string;
  txUrl: string;
}

export interface LaunchSnapshot {
  address: string;
  name: string;
  symbol: string;
  chainName: string;
  creator: string;
}

export type BotCommand =
  'price' | 'ca' | 'help' | 'community' | 'start' | 'token' | 'track' | 'untrack' | 'tracking';

const COMMANDS: readonly BotCommand[] = [
  'price',
  'ca',
  'help',
  'community',
  'start',
  'token',
  'track',
  'untrack',
  'tracking',
];

/** Commands a group other than goton's community group may use (buy alerts for its token). */
export const GROUP_TRACKING_COMMANDS: readonly BotCommand[] = ['track', 'untrack', 'tracking'];

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** $1.23M, $4.5K, $12.34, $0.000123: enough digits to be useful at any size. */
export function formatUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0';
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toPrecision(3)}`;
}

/** 1.23M, 4.5K, 12.34: token and quote amounts. */
export function formatAmount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  if (value >= 1) return value.toFixed(2);
  return value.toPrecision(3);
}

const short = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`;

/**
 * The command in a message, or null. Accepts `/price` and `/price@thisbot`, but not a command
 * addressed to another bot in the same group.
 */
export function parseCommand(text: string, botUsername?: string): BotCommand | null {
  const match = /^\/([a-z]+)(?:@([A-Za-z0-9_]+))?(?:\s|$)/.exec(text.trim());
  if (!match) return null;
  if (match[2] && botUsername && match[2].toLowerCase() !== botUsername.toLowerCase()) return null;
  const command = match[1] as BotCommand;
  return COMMANDS.includes(command) ? command : null;
}

/** The first word after the command (`/token 0xabc` gives `0xabc`), or null. */
export function commandArgument(text: string): string | null {
  const parts = text.trim().split(/\s+/);
  return parts.length > 1 ? parts[1] : null;
}

export interface TopicSnapshot {
  id: number;
  title: string;
  author: string;
}

export interface DigestSnapshot {
  launches: number;
  volumeUsd: number;
  trades: number;
  top: Array<{ symbol: string; address: string; chainName: string; volumeUsd: number }>;
}

export function buyAlert(buy: BuySnapshot, appUrl: string): string {
  const t = buy.token;
  return [
    `<b>${escapeHtml(t.symbol)} buy</b> on ${escapeHtml(t.chainName)}`,
    '',
    `Spent: ${formatAmount(buy.quoteAmount)} ${escapeHtml(buy.quoteSymbol)} (${formatUsd(buy.valueUsd)})`,
    `Got: ${formatAmount(buy.tokenAmount)} ${escapeHtml(t.symbol)}`,
    `Buyer: <code>${short(buy.buyer)}</code>`,
    `Price: ${formatUsd(t.priceUsd)} · MC: ${formatUsd(t.marketCapUsd)}`,
    '',
    `<a href="${buy.txUrl}">Transaction</a> · <a href="${appUrl}/token/${t.address}">Chart on goton</a>`,
  ].join('\n');
}

export function launchAnnouncement(launch: LaunchSnapshot, appUrl: string): string {
  return [
    `<b>New launch on ${escapeHtml(launch.chainName)}</b>`,
    '',
    `${escapeHtml(launch.name)} (${escapeHtml(launch.symbol)})`,
    `CA: <code>${launch.address}</code>`,
    `Creator: <code>${short(launch.creator)}</code>`,
    '',
    `<a href="${appUrl}/token/${launch.address}">Trade on goton</a>`,
    '<i>Anyone can launch on goton. A listing here is not an endorsement; do your own research.</i>',
  ].join('\n');
}

export function priceReply(tokens: TokenSnapshot[], appUrl: string): string {
  if (tokens.length === 0) return 'Prices are not available right now. Try again in a minute.';
  const lines = tokens.map(
    (t) =>
      `<b>${escapeHtml(t.symbol)}</b> on ${escapeHtml(t.chainName)}: ${formatUsd(t.priceUsd)} · ` +
      `MC ${formatUsd(t.marketCapUsd)} · 24h vol ${formatUsd(t.volume24hUsd)}\n` +
      `<a href="${appUrl}/token/${t.address}">Chart</a>`,
  );
  return ['<b>$GOTON price</b>', '', ...lines].join('\n');
}

export function caReply(
  tokens: Array<{ chainName: string; address: string; main?: boolean }>,
  docsUrl: string,
): string {
  const line = (t: { chainName: string; address: string }) =>
    `${escapeHtml(t.chainName)}: <code>${t.address}</code>`;
  const main = tokens.filter((t) => t.main);
  const community = tokens.filter((t) => !t.main);
  return [
    '<b>$GOTON contracts</b>',
    '',
    ...(main.length ? ['Main $GOTON', ...main.map(line), ''] : []),
    ...(community.length
      ? [
          'GOTON community tokens (separate tokens, 2% trade tax to the team)',
          ...community.map(line),
          '',
        ]
      : []),
    `Any other "GOTON" is not ours. Source: <a href="${docsUrl}/integration/api">docs</a>`,
  ].join('\n');
}

export function communityReply(appUrl: string): string {
  return [
    `Chat and discussions on goton: <a href="${appUrl}/community">${appUrl.replace(/^https?:\/\//, '')}/community</a>`,
    'Admins never DM you first and never ask for your seed phrase or keys.',
  ].join('\n');
}

export function helpReply(): string {
  return [
    '<b>goton bot</b>',
    '/price: $GOTON price and market cap',
    '/ca: $GOTON contract addresses',
    '/token &lt;address&gt;: price and market cap of any goton token',
    '/community: goton community chat and discussions',
    '/track &lt;address&gt;: buy and graduation alerts for a goton token in your own group (admins)',
    '/help: this list',
  ].join('\n');
}

export function tokenReply(token: TokenSnapshot | null, appUrl: string): string {
  if (!token) return 'Not a token launched on goton. Send /token followed by its contract address.';
  return [
    `<b>${escapeHtml(token.name)} (${escapeHtml(token.symbol)})</b> on ${escapeHtml(token.chainName)}`,
    `Price: ${formatUsd(token.priceUsd)} · MC: ${formatUsd(token.marketCapUsd)} · 24h vol: ${formatUsd(token.volume24hUsd)}`,
    `CA: <code>${token.address}</code>`,
    `<a href="${appUrl}/token/${token.address}">Chart on goton</a>`,
    '<i>Anyone can launch on goton. Not an endorsement; do your own research.</i>',
  ].join('\n');
}

export function topicAnnouncement(topic: TopicSnapshot, appUrl: string): string {
  return [
    '<b>New discussion on goton</b>',
    '',
    escapeHtml(topic.title),
    `by ${escapeHtml(topic.author)}`,
    '',
    `<a href="${appUrl}/community/t/${topic.id}">Join the discussion</a>`,
  ].join('\n');
}

export function dailyDigest(digest: DigestSnapshot, appUrl: string): string {
  const lines = [
    '<b>goton, last 24 hours</b>',
    '',
    `New launches: ${digest.launches}`,
    `Trades: ${digest.trades} · Volume: ${formatUsd(digest.volumeUsd)}`,
  ];
  if (digest.top.length > 0) {
    lines.push('', '<b>Most traded</b>');
    digest.top.forEach((t, i) =>
      lines.push(
        `${i + 1}. <a href="${appUrl}/token/${t.address}">${escapeHtml(t.symbol)}</a> on ${escapeHtml(t.chainName)}: ${formatUsd(t.volumeUsd)}`,
      ),
    );
  }
  lines.push(
    '',
    `<a href="${appUrl}/launchpad">Explore goton</a> · <a href="${appUrl}/community">Community</a>`,
  );
  return lines.join('\n');
}

/** Graduation milestones announced for a bonding-curve token, in percent. */
export const GRADUATION_MILESTONES = [50, 80, 90, 100] as const;

export interface MilestoneSnapshot {
  address: string;
  symbol: string;
  chainName: string;
  /** The milestone reached: 50, 80, 90 or 100 (graduated). */
  milestone: number;
  marketCapUsd: number;
}

export function milestoneAlert(m: MilestoneSnapshot, appUrl: string): string {
  const link = `<a href="${appUrl}/token/${m.address}">Chart on goton</a>`;
  if (m.milestone >= 100) {
    return [
      `<b>${escapeHtml(m.symbol)} graduated</b> on ${escapeHtml(m.chainName)}`,
      '',
      'Its liquidity is now in a Uniswap v4 pool, locked forever.',
      `MC: ${formatUsd(m.marketCapUsd)}`,
      '',
      link,
    ].join('\n');
  }
  return [
    `<b>${escapeHtml(m.symbol)} is ${m.milestone}% of the way to graduation</b> on ${escapeHtml(m.chainName)}`,
    '',
    `MC: ${formatUsd(m.marketCapUsd)}`,
    'At 100% its liquidity moves into a locked Uniswap v4 pool.',
    '',
    link,
    '<i>Not financial advice; do your own research.</i>',
  ].join('\n');
}

export type TrackResult =
  | { kind: 'added'; symbol: string; chainName: string; address: string; minUsd: number }
  | { kind: 'removed'; address: string }
  | { kind: 'list'; tokens: Array<{ symbol: string; address: string; minUsd: number }> }
  | { kind: 'usage' }
  | { kind: 'not-admin' }
  | { kind: 'group-only' }
  | { kind: 'not-found' }
  | { kind: 'limit'; max: number }
  | { kind: 'not-tracked' };

export function trackReply(r: TrackResult, appUrl: string): string {
  switch (r.kind) {
    case 'added':
      return [
        `Tracking <b>${escapeHtml(r.symbol)}</b> on ${escapeHtml(r.chainName)} in this group.`,
        `Buys of ${formatUsd(r.minUsd)} or more and graduation milestones will be posted here.`,
        `<a href="${appUrl}/token/${r.address}">Chart on goton</a> · /untrack ${r.address} to stop`,
      ].join('\n');
    case 'removed':
      return `Stopped tracking <code>${r.address}</code> in this group.`;
    case 'list':
      return r.tokens.length
        ? [
            '<b>Tracked in this group</b>',
            ...r.tokens.map(
              (t) =>
                `${escapeHtml(t.symbol)}: <code>${t.address}</code> (buys from ${formatUsd(t.minUsd)})`,
            ),
          ].join('\n')
        : 'Nothing is tracked in this group. An admin can send /track followed by a goton token address.';
    case 'usage':
      return 'Send /track followed by the contract address of a token launched on goton, and optionally the minimum buy in USD, for example: /track 0xabc... 10';
    case 'not-admin':
      return 'Only an admin of this group can change what the bot tracks.';
    case 'group-only':
      return 'Add @gotonlabs_bot to your group, then send /track there.';
    case 'not-found':
      return 'Not a token launched on goton. Check the contract address on goton.fun.';
    case 'limit':
      return `This group already tracks ${r.max} tokens. Send /untrack with an address first.`;
    case 'not-tracked':
      return 'That token is not tracked in this group.';
  }
}
