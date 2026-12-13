import { buildEraseDataSignMessage, SESSION_SIGN_IN_STATEMENT } from '@goton/shared-types';
import { apiFetch, uploadFile } from './api-client';
import { getWalletClient } from './viem-client';
import { readStoredSession, storeSession, type StoredSession } from './session-store';

export { hasStoredSession, onSessionOpened } from './session-store';

/**
 * Authorization header for social actions (likes, reposts, sentiment) as `address`.
 * Signs one EIP-4361 sign-in message per 24h and reuses the resulting session token (API-09).
 */
export async function getSessionHeaders(address: string): Promise<Record<string, string>> {
  let session = readStoredSession(address);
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
    // Loaded on demand: viem/siwe would otherwise ship in the entry chunk (JS budget guard).
    const { createSiweMessage } = await import('viem/siwe');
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
    storeSession(address, session);
  }
  return { Authorization: `Bearer ${session.token}` };
}

/**
 * Uploads a file to IPFS as `address`. The API only takes uploads from signed-in wallets (GT-02),
 * so this signs in first when no session is stored.
 */
export async function uploadAsWallet<T>(
  address: string | null | undefined,
  file: File,
): Promise<T> {
  if (!address) throw new Error('Connect your wallet to upload');
  return uploadFile<T>('/api/ipfs/upload', file, 'file', await getSessionHeaders(address));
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
