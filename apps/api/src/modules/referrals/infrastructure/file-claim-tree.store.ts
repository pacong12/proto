import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defaultDbPath } from '../../../core/sqlite/sqlite-rows';
import type { ClaimTree } from '../domain/referral-claims';

/**
 * Where claims trees live: REFERRAL_CLAIMS_DIR, else `referral-claims/` next to the database
 * (the API's data volume in production).
 */
export function claimTreesDir(env: Record<string, string | undefined> = process.env): string {
  if (env.REFERRAL_CLAIMS_DIR) return path.resolve(env.REFERRAL_CLAIMS_DIR);
  return path.resolve(path.dirname(path.resolve(env.DB_PATH || defaultDbPath)), 'referral-claims');
}

/** Claims trees on disk: `<dir>/<chainId>/epoch-<n>.json`, one file per epoch, never rewritten. */
export class FileClaimTreeStore {
  constructor(private readonly dir: string) {}

  private chainDir(chainId: number) {
    return path.join(this.dir, String(chainId));
  }

  async chains(): Promise<number[]> {
    try {
      const names = await readdir(this.dir);
      return names.filter((n) => /^\d+$/.test(n)).map(Number);
    } catch {
      return [];
    }
  }

  /** Epochs stored for a chain, newest first. */
  async epochs(chainId: number): Promise<number[]> {
    try {
      const names = await readdir(this.chainDir(chainId));
      return names
        .map((n) => /^epoch-(\d+)\.json$/.exec(n)?.[1])
        .filter((n): n is string => !!n)
        .map(Number)
        .sort((a, b) => b - a);
    } catch {
      return [];
    }
  }

  async get(chainId: number, epoch: number): Promise<ClaimTree | null> {
    try {
      const raw = await readFile(path.join(this.chainDir(chainId), `epoch-${epoch}.json`), 'utf8');
      return JSON.parse(raw) as ClaimTree;
    } catch {
      return null;
    }
  }

  /** The newest `count` trees of a chain. */
  async latest(chainId: number, count = 1): Promise<ClaimTree[]> {
    const epochs = (await this.epochs(chainId)).slice(0, count);
    const trees = await Promise.all(epochs.map((e) => this.get(chainId, e)));
    return trees.filter((t): t is ClaimTree => t !== null);
  }

  /** Writes a new epoch; refuses to overwrite one (a published tree is immutable). */
  async save(tree: ClaimTree): Promise<string> {
    const dir = this.chainDir(tree.chainId);
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `epoch-${tree.epoch}.json`);
    if ((await this.get(tree.chainId, tree.epoch)) !== null) {
      throw new Error(`Epoch ${tree.epoch} already exists for chain ${tree.chainId}`);
    }
    const tmp = `${file}.tmp`;
    await writeFile(tmp, JSON.stringify(tree, null, 2));
    await rename(tmp, file);
    return file;
  }
}
