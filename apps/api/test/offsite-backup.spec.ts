import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  decryptBackup,
  encryptBackup,
  offsiteBackupFromEnv,
  parseBackupKey,
  restoreBackup,
  shipBackup,
  type BackupObjectStore,
} from '../src/core/sqlite/offsite-backup';

const KEY = crypto.randomBytes(32);

function memoryStore(): BackupObjectStore & { objects: Map<string, Uint8Array> } {
  const objects = new Map<string, Uint8Array>();
  return {
    objects,
    write: async (key, data) => {
      objects.set(key, data);
    },
    read: async (key) => {
      const data = objects.get(key);
      if (!data) throw new Error(`missing ${key}`);
      return data;
    },
  };
}

describe('off-site backups (GT-05)', () => {
  it('round-trips a backup and never stores the plaintext', () => {
    const plain = Buffer.from('SQLite format 3\u0000 comments, profiles, follows');
    const blob = encryptBackup(plain, KEY);
    expect(blob.includes(plain)).toBe(false);
    expect(decryptBackup(blob, KEY).equals(plain)).toBe(true);
  });

  it('rejects a wrong key, a changed byte and foreign data', () => {
    const blob = encryptBackup(Buffer.from('database bytes'), KEY);
    expect(() => decryptBackup(blob, crypto.randomBytes(32))).toThrow();
    const tampered = Buffer.from(blob);
    tampered[tampered.length - 1] ^= 1;
    expect(() => decryptBackup(tampered, KEY)).toThrow();
    expect(() => decryptBackup(Buffer.from('not a backup at all, really'), KEY)).toThrow(
      'Not an encrypted goton backup',
    );
  });

  it('accepts a 32-byte key as hex or base64 only', () => {
    expect(parseBackupKey(KEY.toString('hex')).equals(KEY)).toBe(true);
    expect(parseBackupKey(KEY.toString('base64')).equals(KEY)).toBe(true);
    expect(() => parseBackupKey('too-short')).toThrow('32 bytes');
  });

  it('is off when nothing is set and refuses a half configuration', () => {
    expect(offsiteBackupFromEnv({})).toBeNull();
    expect(() => offsiteBackupFromEnv({ BACKUP_S3_BUCKET: 'goton-backups' })).toThrow(
      'half configured',
    );
  });

  it('ships the encrypted file under the prefix and restores it byte for byte', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offsite-'));
    const file = path.join(dir, 'proto-2026-12-13T05-00-00-000Z.sqlite');
    const plain = crypto.randomBytes(4096);
    fs.writeFileSync(file, plain);
    const store = memoryStore();
    const offsite = { store, key: KEY, prefix: 'proto/' };

    const objectKey = await shipBackup(file, offsite);
    expect(objectKey).toBe('proto/proto-2026-12-13T05-00-00-000Z.sqlite.enc');
    expect(Buffer.from(store.objects.get(objectKey)!).includes(plain)).toBe(false);

    const restored = path.join(dir, 'restored.sqlite');
    await restoreBackup(objectKey, restored, offsite);
    expect(fs.readFileSync(restored).equals(plain)).toBe(true);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
