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

export type BotCommand = 'price' | 'ca' | 'help' | 'community' | 'start';

const COMMANDS: readonly BotCommand[] = ['price', 'ca', 'help', 'community', 'start'];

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
  tokens: Array<{ chainName: string; address: string }>,
  docsUrl: string,
): string {
  return [
    '<b>Official $GOTON contracts</b>',
    '',
    ...tokens.map((t) => `${escapeHtml(t.chainName)}: <code>${t.address}</code>`),
    '',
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
    '/ca: official $GOTON contract addresses',
    '/community: goton community chat and discussions',
    '/help: this list',
  ].join('\n');
}
