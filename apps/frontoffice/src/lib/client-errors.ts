import { API_BASE_URL } from './api-client';

/** Where an uncaught error was caught; matches the API's ClientErrorSource. */
export type ClientErrorSource = 'vue' | 'router' | 'window' | 'promise';

/** Most reports one page load sends: a render loop must not flood the API. */
const MAX_REPORTS = 10;

/**
 * Errors that are not goton bugs: a wallet the user declined, browser extensions, a dropped
 * connection and a benign layout warning. Reporting them would only bury the real ones.
 */
const IGNORED = [
  /user (rejected|denied|cancel)/i,
  /ResizeObserver loop/i,
  /chrome-extension:|moz-extension:|safari-extension:/i,
  /Failed to fetch|NetworkError|Load failed|network error/i,
  /Failed to fetch dynamically imported module|Importing a module script failed/i,
];

const sent = new Set<string>();

/** The message and stack of a caught value. */
function describe(err: unknown): { message: string; stack?: string } {
  if (err instanceof Error) return { message: err.message || err.name, stack: err.stack };
  return { message: typeof err === 'string' ? err : String(err) };
}

/** Whether a report should be sent; exported for tests. */
export function shouldReport(message: string, stack = ''): boolean {
  if (!message.trim()) return false;
  return !IGNORED.some((re) => re.test(message) || re.test(stack));
}

/**
 * Sends an uncaught error to the API log, once per distinct message per page load and at most
 * ten times. Only the message, stack and pathname go out (the API redacts addresses and hashes
 * again); the wallet, the query string and the user agent do not. Never throws.
 */
export function reportClientError(source: ClientErrorSource, err: unknown): void {
  try {
    if (!import.meta.env.PROD) return;
    const { message, stack } = describe(err);
    if (!shouldReport(message, stack)) return;
    const key = `${source}:${message}`;
    if (sent.has(key) || sent.size >= MAX_REPORTS) return;
    sent.add(key);
    void fetch(`${API_BASE_URL}/api/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source,
        message: message.slice(0, 500),
        stack: stack?.slice(0, 4000),
        path: globalThis.location?.pathname ?? '/',
      }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Reporting must never break the page.
  }
}

/** Reports uncaught errors and unhandled promise rejections outside Vue. */
export function installGlobalErrorReporting(): void {
  window.addEventListener('error', (e) => reportClientError('window', e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => reportClientError('promise', e.reason));
}
