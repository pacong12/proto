import type { CachePort } from '../../../core/ports/cache.port';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface UploadGuardOptions {
  /** Uploads one wallet may make per rolling day. */
  perWalletDaily: number;
  /** Uploads all wallets together may make per rolling day. */
  globalDaily: number;
  /** Free bytes the upload disk must keep; uploads stop below it so the database can still write. */
  minFreeBytes: number;
}

export interface UploadRejection {
  code: string;
  message: string;
  status: number;
}

function positiveIntEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

/** UPLOAD_PER_WALLET_DAILY, UPLOAD_GLOBAL_DAILY and UPLOAD_MIN_FREE_BYTES, with safe defaults. */
export function uploadGuardOptionsFromEnv(): UploadGuardOptions {
  return {
    perWalletDaily: positiveIntEnv('UPLOAD_PER_WALLET_DAILY', 30),
    globalDaily: positiveIntEnv('UPLOAD_GLOBAL_DAILY', 2_000),
    minFreeBytes: positiveIntEnv('UPLOAD_MIN_FREE_BYTES', 2 * 1024 * 1024 * 1024),
  };
}

/**
 * Admits an upload by a signed-in wallet (GT-02). Uploads land on the disk the SQLite database
 * uses, so they are bounded per wallet and in total per day, and refused outright when free space
 * falls under the reserve. Runs before the body is read, so a refused upload costs no bandwidth.
 */
export class UploadGuard {
  constructor(
    private readonly cache: CachePort,
    /** Free bytes on the upload disk, or null when it cannot be measured. */
    private readonly freeBytes: () => number | null,
    private readonly options: UploadGuardOptions = uploadGuardOptionsFromEnv(),
  ) {}

  async admit(wallet: string): Promise<UploadRejection | null> {
    const free = this.freeBytes();
    if (free !== null && free < this.options.minFreeBytes) {
      return {
        code: 'UPLOADS_UNAVAILABLE',
        message: 'Uploads are paused for now. Please try again later.',
        status: 503,
      };
    }
    const walletCount = await this.cache.increment(`upload:wallet:${wallet.toLowerCase()}`, DAY_MS);
    if (walletCount > this.options.perWalletDaily) {
      return {
        code: 'UPLOAD_QUOTA_EXCEEDED',
        message: `You can upload ${this.options.perWalletDaily} files a day. Please try again tomorrow.`,
        status: 429,
      };
    }
    const globalCount = await this.cache.increment('upload:global', DAY_MS);
    if (globalCount > this.options.globalDaily) {
      return {
        code: 'UPLOADS_UNAVAILABLE',
        message: 'Uploads are paused for now. Please try again later.',
        status: 503,
      };
    }
    return null;
  }
}
