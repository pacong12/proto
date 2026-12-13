import { describe, expect, it } from 'vitest';
import { UploadGuard } from '../src/modules/ipfs';
import { InMemoryCacheAdapter } from '../src/modules/observability/infrastructure/in-memory-cache.adapter';
import { createSessionToken } from '../src/core/auth/session';
import { server } from '../src/server';

const WALLET_A = '0x1111111111111111111111111111111111111111';
const WALLET_B = '0x2222222222222222222222222222222222222222';
const PLENTY = 10 * 1024 * 1024 * 1024;

function guard(freeBytes: number | null, perWalletDaily = 2, globalDaily = 3): UploadGuard {
  return new UploadGuard(new InMemoryCacheAdapter(), () => freeBytes, {
    perWalletDaily,
    globalDaily,
    minFreeBytes: 1024,
  });
}

describe('UploadGuard (GT-02)', () => {
  it('admits uploads up to the per-wallet daily quota', async () => {
    const g = guard(PLENTY);
    expect(await g.admit(WALLET_A)).toBeNull();
    expect(await g.admit(WALLET_A)).toBeNull();
    expect(await g.admit(WALLET_A)).toMatchObject({ code: 'UPLOAD_QUOTA_EXCEEDED', status: 429 });
  });

  it('counts a wallet the same whatever its address case', async () => {
    const g = guard(PLENTY, 1);
    expect(await g.admit(WALLET_A)).toBeNull();
    expect(await g.admit(WALLET_A.toUpperCase().replace('0X', '0x'))).toMatchObject({
      status: 429,
    });
  });

  it('stops every wallet once the global daily quota is used', async () => {
    const g = guard(PLENTY, 5, 3);
    expect(await g.admit(WALLET_A)).toBeNull();
    expect(await g.admit(WALLET_A)).toBeNull();
    expect(await g.admit(WALLET_B)).toBeNull();
    expect(await g.admit(WALLET_B)).toMatchObject({ code: 'UPLOADS_UNAVAILABLE', status: 503 });
  });

  it('refuses uploads when the disk is under its free-space reserve', async () => {
    expect(await guard(512).admit(WALLET_A)).toMatchObject({
      code: 'UPLOADS_UNAVAILABLE',
      status: 503,
    });
  });

  it('does not block uploads when free space cannot be measured', async () => {
    expect(await guard(null).admit(WALLET_A)).toBeNull();
  });
});

describe('POST /api/ipfs/upload session gate', () => {
  const PNG = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('session-gated-upload'),
  ]);
  const upload = (headers: Record<string, string> = {}) =>
    server.fetch(
      new Request('http://localhost:3001/api/ipfs/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'image/png', ...headers },
        body: PNG,
      }),
    );

  it('rejects an upload without a wallet session', async () => {
    const res = await upload();
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error?: { code?: string } };
    expect(body.error?.code).toBe('SESSION_REQUIRED');
  });

  it('rejects a forged session token', async () => {
    const res = await upload({ Authorization: 'Bearer forged.token' });
    expect(res.status).toBe(401);
  });

  it('accepts an upload from a signed-in wallet', async () => {
    const res = await upload({ Authorization: `Bearer ${createSessionToken(WALLET_A).token}` });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { success: boolean; data?: { cid?: string } };
    expect(body.success).toBe(true);
    expect(body.data?.cid).toMatch(/^bafkrei/);
  });
});
