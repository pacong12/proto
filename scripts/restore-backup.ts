/**
 * Download and decrypt one off-site SQLite backup (GT-05).
 *
 * Usage:
 *   bun run --env-file=.env scripts/restore-backup.ts <object key> <output .sqlite path>
 *   bun run --env-file=.env scripts/restore-backup.ts proto/proto-2026-12-13T05-00-00-000Z.sqlite.enc ./restored.sqlite
 *
 * Reads the same BACKUP_S3_* and BACKUP_ENCRYPTION_KEY settings as the API. List the bucket in the
 * Cloudflare dashboard (R2) to find the newest object key. The output is a plain SQLite file:
 * stop the API, replace /app/data/proto.sqlite with it (remove any -wal and -shm files next to the
 * old one), and start the API; data newer than the backup is re-indexed from chain.
 */
import { offsiteBackupFromEnv, restoreBackup } from '../apps/api/src/core/sqlite/offsite-backup';

const [objectKey, target] = process.argv.slice(2);
if (!objectKey || !target) {
  console.error('Usage: bun scripts/restore-backup.ts <object key> <output .sqlite path>');
  process.exit(1);
}
const offsite = offsiteBackupFromEnv();
if (!offsite) {
  console.error('Set BACKUP_S3_* and BACKUP_ENCRYPTION_KEY first');
  process.exit(1);
}
await restoreBackup(objectKey, target, offsite);
console.log(`Restored ${objectKey} to ${target}`);
