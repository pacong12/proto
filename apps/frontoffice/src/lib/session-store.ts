/**
 * Stored social sessions and their listeners, with no wallet or RPC dependency, so the app shell
 * (App.vue, referral attribution) can use them without pulling viem into the entry chunk.
 * Signing in lives in ./session.
 */

export interface StoredSession {
  token: string;
  expiresAt: number;
}

const KEY_PREFIX = 'proto:session:';
/** Refresh a little before expiry so an action never races the deadline. */
const EXPIRY_MARGIN_MS = 5 * 60 * 1000;

export function readStoredSession(address: string): StoredSession | null {
  try {
    const raw = localStorage.getItem(KEY_PREFIX + address.toLowerCase());
    const parsed = raw ? (JSON.parse(raw) as StoredSession) : null;
    return parsed && parsed.expiresAt - EXPIRY_MARGIN_MS > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

/** Stores a new session for `address` and tells every listener it opened. */
export function storeSession(address: string, session: StoredSession): void {
  try {
    localStorage.setItem(KEY_PREFIX + address.toLowerCase(), JSON.stringify(session));
  } catch {
    // Storage unavailable: the session simply is not reused.
  }
  for (const listener of sessionListeners) listener(address);
}

type SessionListener = (address: string) => void;
const sessionListeners = new Set<SessionListener>();

/** Calls `listener` with the wallet each time a new session is opened. Returns an unsubscribe. */
export function onSessionOpened(listener: SessionListener): () => void {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

/** Whether a still-valid session for `address` is stored (no wallet prompt needed). */
export function hasStoredSession(address: string): boolean {
  return readStoredSession(address) !== null;
}
