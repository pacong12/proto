import { describe, it, expect, vi, afterEach } from 'vitest';
import { privateKeyToAccount } from 'viem/accounts';
import {
  buildSessionSignMessage,
  LEGACY_SIGNATURES_ACCEPTED_UNTIL,
  SESSION_SIGN_IN_STATEMENT,
  SESSION_TTL_MS,
} from '@goton/shared-types';
import { createSiweMessage } from 'viem/siwe';
import { numberToHex, parseSignature, serializeSignature, verifyMessage, type Hex } from 'viem';
import { createSessionToken, verifySessionToken } from '../src/core/auth/session';
import { safeTokenCompare } from '../src/core/auth/guards';
import { canonicalSignatureKey } from '../src/core/auth/signature';
import { server } from '../src/server';

const signer = privateKeyToAccount(
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
);
const other = '0x2222222222222222222222222222222222222222';

const SITE = { domain: 'localhost:5173', uri: 'http://localhost:5173' };

const post = (body: unknown) =>
  server.fetch(
    new Request('http://localhost:3001/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );

async function nonce(): Promise<string> {
  const res = await server.fetch(new Request('http://localhost:3001/api/auth/nonce'));
  return ((await res.json()) as { data: { nonce: string } }).data.nonce;
}

/** A signed EIP-4361 sign-in, overridable field by field. */
async function signIn(
  overrides: Partial<Parameters<typeof createSiweMessage>[0]> = {},
): Promise<{ message: string; signature: Hex }> {
  const message = createSiweMessage({
    ...SITE,
    address: signer.address,
    chainId: 4663,
    nonce: await nonce(),
    issuedAt: new Date(),
    statement: SESSION_SIGN_IN_STATEMENT,
    version: '1',
    ...overrides,
  });
  return { message, signature: await signer.signMessage({ message }) };
}

async function openSession(overrides: Partial<Parameters<typeof createSiweMessage>[0]> = {}) {
  return post(await signIn(overrides));
}

/** The sign-in message of clients built before GT-03 (no domain, chain or nonce). */
async function openLegacySession(issuedAt = Date.now(), address: string = signer.address) {
  const signature = await signer.signMessage({
    message: buildSessionSignMessage({ address: signer.address, issuedAt }),
  });
  return post({ address, issuedAt, signature });
}

describe('Wallet sessions for social actions (API-09)', () => {
  it('issues tokens bound to an address and rejects tampering or expiry', () => {
    const now = Date.now();
    const { token, expiresAt } = createSessionToken(signer.address, now);
    expect(expiresAt).toBe(now + SESSION_TTL_MS);
    expect(verifySessionToken(token, now)).toBe(signer.address.toLowerCase());

    const [payload, mac] = token.split('.');
    const forged = Buffer.from(`${other}.${expiresAt}`).toString('base64url');
    expect(verifySessionToken(`${forged}.${mac}`, now)).toBeNull();
    expect(verifySessionToken(`${payload}.${mac}x`, now)).toBeNull();
    expect(verifySessionToken(token, expiresAt + 1)).toBeNull();
    // Same character count, more bytes: rejected, not a throw (a 500).
    expect(verifySessionToken(`${payload}.${'é'.repeat(mac.length)}`, now)).toBeNull();
  });

  it('compares bearer secrets by bytes, so non-ASCII input is refused, not a throw', () => {
    expect(safeTokenCompare('secret', 'secret')).toBe(true);
    expect(safeTokenCompare('ééééé', 'abcde')).toBe(false);
  });

  it('keys a signature once, whatever its encoding (v 0/1, high s, hex case)', async () => {
    const sig = await signer.signMessage({ message: 'x' });
    const { r, s, yParity } = parseSignature(sig);
    const n = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
    const variants: Hex[] = [
      sig.toUpperCase().replace('0X', '0x') as Hex,
      serializeSignature({ r, s, yParity })
        .slice(0, 130)
        .concat(yParity ? '01' : '00') as Hex,
      serializeSignature({
        r,
        s: numberToHex(n - BigInt(s), { size: 32 }),
        yParity: yParity ? 0 : 1,
      }),
    ];
    for (const v of variants) {
      expect(await verifyMessage({ address: signer.address, message: 'x', signature: v })).toBe(
        true,
      );
      expect(canonicalSignatureKey(v)).toBe(canonicalSignatureKey(sig));
    }
    expect(canonicalSignatureKey('0x1234')).toBeNull();
  });

  it('exchanges a fresh wallet signature for a session token', async () => {
    const res = await openSession();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(verifySessionToken(json.data.token)).toBe(signer.address.toLowerCase());
  });

  it('rejects signatures for another address or stale sign-in messages', async () => {
    const signed = await signIn();
    expect(
      (await post({ ...signed, message: signed.message.replace(signer.address, other) })).status,
    ).toBe(401);
    expect((await openSession({ issuedAt: new Date(Date.now() - 11 * 60 * 1000) })).status).toBe(
      401,
    );
    expect((await openSession({ expirationTime: new Date(Date.now() - 1000) })).status).toBe(401);
  });

  it('accepts each nonce once (GT-03)', async () => {
    const signed = await signIn();
    expect((await post(signed)).status).toBe(200);
    const replay = await post(signed);
    expect(replay.status).toBe(401);
    expect(((await replay.json()) as { error: { code: string } }).error.code).toBe('INVALID_NONCE');
  });

  it('rejects a nonce the API never issued', async () => {
    expect((await openSession({ nonce: 'notissuedbytheapi1' })).status).toBe(401);
  });

  it('rejects messages for another site, or whose domain and URI disagree (GT-03)', async () => {
    const foreign = await openSession({
      domain: 'goton-airdrop.example',
      uri: 'https://goton-airdrop.example',
    });
    expect(foreign.status).toBe(401);
    expect(((await foreign.json()) as { error: { code: string } }).error.code).toBe(
      'INVALID_SIGN_IN',
    );
    expect((await openSession({ domain: 'evil.example' })).status).toBe(401);
  });

  it('accepts the pre-GT-03 message only until the legacy cutoff', async () => {
    expect((await openLegacySession()).status).toBe(200);
    expect((await openLegacySession(Date.now(), other)).status).toBe(401);
    expect((await openLegacySession(Date.now() - 11 * 60 * 1000)).status).toBe(401);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(LEGACY_SIGNATURES_ACCEPTED_UNTIL + 60_000);
    expect((await openLegacySession()).status).toBe(400);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('refuses a like attributed to a different wallet than the session', async () => {
    const { token } = createSessionToken(signer.address);
    const like = (userAddress: string) =>
      server.fetch(
        new Request('http://localhost:3001/api/comments/some-comment/like', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ userAddress }),
        }),
      );
    expect((await like(other)).status).toBe(403);
    expect((await like(signer.address)).status).toBe(200);
  });
});
