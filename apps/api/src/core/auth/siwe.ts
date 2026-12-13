import { generateSiweNonce, parseSiweMessage } from 'viem/siwe';
import type { Address } from 'viem';
import type { CachePort } from '../ports/cache.port';

/** How long a nonce stays valid, and how old a sign-in message may be. */
export const SIWE_MAX_AGE_MS = 10 * 60 * 1000;

/**
 * Single-use sign-in nonces (GT-03). A nonce is issued by GET /api/auth/nonce and consumed by the
 * first POST /api/auth/session that presents it, so a captured signature cannot be replayed.
 */
export class SiweNonceStore {
  constructor(private readonly cache: CachePort) {}

  async issue(): Promise<string> {
    const nonce = generateSiweNonce();
    await this.cache.set(`siwe:nonce:${nonce}`, 1, Math.ceil(SIWE_MAX_AGE_MS / 1000));
    return nonce;
  }

  /** True once per issued nonce; false for unknown, expired or already used nonces. */
  async consume(nonce: string): Promise<boolean> {
    const key = `siwe:nonce:${nonce}`;
    if (!(await this.cache.get<number>(key))) return false;
    // The atomic counter decides between concurrent requests carrying the same nonce.
    const uses = await this.cache.increment(`siwe:used:${nonce}`, SIWE_MAX_AGE_MS);
    await this.cache.del(key);
    return uses === 1;
  }
}

export type SiweCheck =
  { ok: true; address: Address; nonce: string } | { ok: false; message: string };

/**
 * Checks an EIP-4361 message before its signature is verified: every field present, `uri` an
 * origin the API serves (the CORS allowlist), `domain` that origin's host, and a recent
 * `issuedAt`. Binding the domain means a signature collected by another site is worthless here.
 */
export function checkSiweMessage(
  message: string,
  isAllowedOrigin: (origin: string) => boolean,
  now = Date.now(),
): SiweCheck {
  const fields = parseSiweMessage(message);
  const { address, domain, uri, nonce, issuedAt, version, chainId, expirationTime, notBefore } =
    fields;
  if (!address || !domain || !uri || !nonce || !issuedAt || version !== '1' || !chainId) {
    return { ok: false, message: 'Sign-in message is incomplete' };
  }
  let origin: URL;
  try {
    origin = new URL(uri);
  } catch {
    return { ok: false, message: 'Sign-in message has an invalid URI' };
  }
  if (!isAllowedOrigin(origin.origin) || origin.host !== domain) {
    return { ok: false, message: 'Sign-in message is for another site' };
  }
  if (Math.abs(now - issuedAt.getTime()) > SIWE_MAX_AGE_MS) {
    return { ok: false, message: 'Sign-in message is older than 10 minutes' };
  }
  if (expirationTime && expirationTime.getTime() <= now) {
    return { ok: false, message: 'Sign-in message has expired' };
  }
  if (notBefore && notBefore.getTime() > now) {
    return { ok: false, message: 'Sign-in message is not valid yet' };
  }
  return { ok: true, address, nonce };
}
