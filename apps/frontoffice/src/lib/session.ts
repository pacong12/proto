import { buildEraseDataSignMessage, SESSION_SIGN_IN_STATEMENT } from '@goton/shared-types';
import { createSiweMessage } from 'viem/siwe';
import { apiFetch } from './api-client';
import { getWalletClient } from './viem-client';

interface StoredSession {
  token: string;
  expiresAt: number;
}

const KEY_PREFIX = 'proto:session:';
/** Refresh a little before expiry so an action never races the deadline. */
const EXPIRY_MARGIN_MS = 5 * 60 * 1000;

function readStored(address: string): StoredSession | null {
  try {
    const raw = localStorage.getItem(KEY_PREFIX + address.toLowerCase());
    const parsed = raw ? (JSON.parse(raw) as StoredSession) : null;
    return parsed && parsed.expiresAt - EXPIRY_MARGIN_MS > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

function store(address: string, session: StoredSession): void {
  try {
    localStorage.setItem(KEY_PREFIX + address.toLowerCase(), JSON.stringify(session));
  } catch {
    // Storage unavailable: the session simply is not reused.
  }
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
  return readStored(address) !== null;
}

/**
 * Authorization header for social actions (likes, reposts, sentiment) as `address`.
 * Signs one EIP-4361 sign-in message per 24h and reuses the resulting session token (API-09).
 */
export async function getSessionHeaders(address: string): Promise<Record<string, string>> {
  let session = readStored(address);
  if (!session) {
    const walletClient = await getWalletClient();
    if (!walletClient) throw new Error('Connect your wallet to continue');
    const [account] = await walletClient.getAddresses();
    if (!account || account.toLowerCase() !== address.toLowerCase()) {
      throw new Error('Connected wallet does not match this account');
    }
    // EIP-4361 (GT-03): bound to this site and to a single-use nonce from the API.
    const { data: nonceData } = await apiFetch<{ success: boolean; data: { nonce: string } }>(
      '/api/auth/nonce',
    );
    const message = createSiweMessage({
      domain: window.location.host,
      uri: window.location.origin,
      address: account,
      chainId: await walletClient.getChainId(),
      nonce: nonceData.nonce,
      issuedAt: new Date(),
      statement: SESSION_SIGN_IN_STATEMENT,
      version: '1',
    });
    const signature = await walletClient.signMessage({ account, message });
    const res = await apiFetch<{ success: boolean; data: StoredSession }>('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({ message, signature }),
    });
    session = res.data;
    store(address, session);
    for (const listener of sessionListeners) listener(address);
  }
  return { Authorization: `Bearer ${session.token}` };
}

/**
 * Body for DELETE /api/users/:address/data. Erasure is irreversible, so the API wants a fresh
 * signature of the delete-my-data message rather than the 24h session token.
 */
export async function signEraseDataRequest(
  address: string,
): Promise<{ issuedAt: number; signature: `0x${string}` }> {
  const walletClient = await getWalletClient();
  if (!walletClient) throw new Error('Connect your wallet to continue');
  const [account] = await walletClient.getAddresses();
  if (!account || account.toLowerCase() !== address.toLowerCase()) {
    throw new Error('Connected wallet does not match this account');
  }
  const issuedAt = Date.now();
  const signature = await walletClient.signMessage({
    account,
    message: buildEraseDataSignMessage({ address: account, issuedAt }),
  });
  return { issuedAt, signature };
}
