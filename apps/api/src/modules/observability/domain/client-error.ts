/** Where in the app an uncaught error was caught. */
export const CLIENT_ERROR_SOURCES = ['vue', 'router', 'window', 'promise'] as const;
export type ClientErrorSource = (typeof CLIENT_ERROR_SOURCES)[number];

export interface ClientErrorReport {
  source: ClientErrorSource;
  message: string;
  stack?: string;
  path: string;
}

const MAX_MESSAGE = 500;
const MAX_STACK = 4000;
const MAX_PATH = 200;

/**
 * Removes what could identify a person from error text: wallet addresses and transaction or
 * signature hashes become placeholders, and URLs lose their query string and fragment (an
 * invite link's ?ref= names its sender).
 */
export function redactClientText(text: string): string {
  return text
    .replace(/0x[a-fA-F0-9]{64,}/g, '0x[hash]')
    .replace(/0x[a-fA-F0-9]{40}/g, '0x[address]')
    .replace(/(https?:\/\/[^\s?#)]+)[?#][^\s)]*/g, '$1');
}

/**
 * A browser error report, validated, trimmed and redacted; null when the body is not one.
 * The path keeps only the pathname, with addresses redacted (/u/0x..., /pnl/0x.../0x...).
 */
export function sanitizeClientError(body: unknown): ClientErrorReport | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const source = CLIENT_ERROR_SOURCES.find((s) => s === b.source);
  if (!source || typeof b.message !== 'string' || b.message.trim() === '') return null;
  const rawPath = typeof b.path === 'string' ? b.path : '/';
  const path = redactClientText(rawPath.split(/[?#]/)[0] || '/').slice(0, MAX_PATH);
  const report: ClientErrorReport = {
    source,
    message: redactClientText(b.message.trim()).slice(0, MAX_MESSAGE),
    path: path.startsWith('/') ? path : '/',
  };
  if (typeof b.stack === 'string' && b.stack.trim() !== '') {
    report.stack = redactClientText(b.stack).slice(0, MAX_STACK);
  }
  return report;
}
