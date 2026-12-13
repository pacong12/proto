import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readSecret } from '../secrets';

/**
 * Off-site copies of the daily SQLite backup (GT-05, DR-04). Each backup is encrypted on the VPS
 * with AES-256-GCM and written to an S3-compatible bucket (Cloudflare R2), so losing the VPS no
 * longer loses comments, profiles, follows, alerts and community posts, and the bucket alone
 * reveals nothing. Retention is the bucket's lifecycle rule (30 days), not this code.
 *
 * Blob layout: MAGIC (5 bytes) | IV (12) | auth tag (16) | ciphertext.
 */
const MAGIC = Buffer.from('GTBK1');
const IV_BYTES = 12;
const TAG_BYTES = 16;

/** Where encrypted backups go. A port, so tests run without a bucket. */
export interface BackupObjectStore {
  write(key: string, data: Uint8Array): Promise<void>;
  read(key: string): Promise<Uint8Array>;
}

/** BACKUP_ENCRYPTION_KEY: 32 bytes as 64 hex characters or base64. */
export function parseBackupKey(raw: string): Buffer {
  const value = raw.trim();
  const key = /^[0-9a-fA-F]{64}$/.test(value)
    ? Buffer.from(value, 'hex')
    : Buffer.from(value, 'base64');
  if (key.length !== 32) {
    throw new Error('BACKUP_ENCRYPTION_KEY must be 32 bytes (64 hex characters or base64)');
  }
  return key;
}

export function encryptBackup(plain: Uint8Array, key: Buffer): Buffer {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body]);
}

/** Throws when the blob is not ours, the key is wrong, or a byte was changed. */
export function decryptBackup(blob: Uint8Array, key: Buffer): Buffer {
  const data = Buffer.from(blob);
  if (data.length < MAGIC.length + IV_BYTES + TAG_BYTES || !data.subarray(0, 5).equals(MAGIC)) {
    throw new Error('Not an encrypted goton backup');
  }
  const iv = data.subarray(5, 5 + IV_BYTES);
  const tag = data.subarray(5 + IV_BYTES, 5 + IV_BYTES + TAG_BYTES);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(data.subarray(5 + IV_BYTES + TAG_BYTES)),
    decipher.final(),
  ]);
}

export interface OffsiteBackup {
  store: BackupObjectStore;
  key: Buffer;
  /** Object key prefix, e.g. `proto/`. */
  prefix: string;
}

/** Encrypts the backup file and writes it as `<prefix><file name>.enc`. Returns the object key. */
export async function shipBackup(file: string, offsite: OffsiteBackup): Promise<string> {
  const objectKey = `${offsite.prefix}${path.basename(file)}.enc`;
  await offsite.store.write(objectKey, encryptBackup(fs.readFileSync(file), offsite.key));
  return objectKey;
}

/** Downloads and decrypts one backup to `target` (see scripts/restore-backup.ts). */
export async function restoreBackup(
  objectKey: string,
  target: string,
  offsite: OffsiteBackup,
): Promise<void> {
  const plain = decryptBackup(await offsite.store.read(objectKey), offsite.key);
  fs.writeFileSync(target, plain);
}

interface BunS3File {
  write(data: Uint8Array): Promise<number>;
  arrayBuffer(): Promise<ArrayBuffer>;
}
interface BunS3ClientCtor {
  new (options: {
    accessKeyId: string;
    secretAccessKey: string;
    bucket: string;
    endpoint: string;
  }): { file(key: string): BunS3File };
}

/**
 * The off-site target from the environment, or null when it is not configured:
 * BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, BACKUP_S3_ACCESS_KEY_ID, BACKUP_S3_SECRET_ACCESS_KEY and
 * BACKUP_ENCRYPTION_KEY (the last three also as `_FILE` Docker secrets), BACKUP_S3_PREFIX
 * (default `proto/`). Throws when it is half configured, so a typo cannot pass for "off".
 */
export function offsiteBackupFromEnv(env: NodeJS.ProcessEnv = process.env): OffsiteBackup | null {
  const endpoint = env.BACKUP_S3_ENDPOINT?.trim();
  const bucket = env.BACKUP_S3_BUCKET?.trim();
  const accessKeyId = readSecret('BACKUP_S3_ACCESS_KEY_ID', env);
  const secretAccessKey = readSecret('BACKUP_S3_SECRET_ACCESS_KEY', env);
  const rawKey = readSecret('BACKUP_ENCRYPTION_KEY', env);
  const values = [endpoint, bucket, accessKeyId, secretAccessKey, rawKey];
  if (values.every((v) => !v)) return null;
  if (values.some((v) => !v)) {
    throw new Error(
      'Off-site backup is half configured: set BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, BACKUP_S3_ACCESS_KEY_ID, BACKUP_S3_SECRET_ACCESS_KEY and BACKUP_ENCRYPTION_KEY, or none of them',
    );
  }
  const S3Client = (globalThis as { Bun?: { S3Client?: BunS3ClientCtor } }).Bun?.S3Client;
  if (!S3Client) throw new Error('Off-site backup needs the Bun runtime (Bun.S3Client)');
  const client = new S3Client({
    accessKeyId: accessKeyId!,
    secretAccessKey: secretAccessKey!,
    bucket: bucket!,
    endpoint: endpoint!,
  });
  return {
    key: parseBackupKey(rawKey!),
    prefix: env.BACKUP_S3_PREFIX?.trim() || 'proto/',
    store: {
      write: async (objectKey, data) => {
        await client.file(objectKey).write(data);
      },
      read: async (objectKey) => new Uint8Array(await client.file(objectKey).arrayBuffer()),
    },
  };
}
