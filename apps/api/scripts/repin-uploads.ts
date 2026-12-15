/**
 * Pins every upload kept in UPLOADS_DIR on IPFS through Pinata, so logos stored while pinning was
 * off become loadable outside goton.fun (Pons, DexScreener, GMGN, wallets, explorers).
 *
 * A file is fixed only when Pinata returns the same CID the upload was saved under: true for raw
 * CIDv1 uploads of one block (up to 256 KiB). Larger files get a different CID from Pinata, so the
 * `ipfs://` URI a token launched with still cannot resolve; they are listed as mismatches.
 *
 * Run inside the API container, after setting PINATA_JWT:
 *   docker exec proto-api bun run apps/api/scripts/repin-uploads.ts --dry-run
 *   docker exec proto-api bun run apps/api/scripts/repin-uploads.ts
 */
import fs from 'fs';
import path from 'path';
import { parseCid } from '../src/modules/ipfs/domain/cid';
import {
  isPinningConfigured,
  PinataPinningAdapter,
} from '../src/modules/ipfs/infrastructure/pinata-pinning.adapter';

const META_SUFFIX = '.meta.json';

interface Summary {
  total: number;
  pinned: number;
  mismatched: { cid: string; pinnedAs: string; bytes: number }[];
  failed: string[];
}

function mimeOf(dir: string, cid: string): string {
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(dir, cid + META_SUFFIX), 'utf8')) as {
      mimeType?: string;
    };
    return meta.mimeType || 'application/octet-stream';
  } catch {
    return 'application/octet-stream';
  }
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  const dir = process.env.UPLOADS_DIR || path.resolve(process.cwd(), 'uploads');
  const cids = fs
    .readdirSync(dir)
    .filter((name) => !name.endsWith(META_SUFFIX) && parseCid(name) !== null);

  const sizes = cids.map((cid) => fs.statSync(path.join(dir, cid)).size);
  const oneBlock = sizes.filter((size) => size <= 262_144).length;
  console.info(
    `${cids.length} uploads in ${dir}: ${oneBlock} of one block (fixable), ${cids.length - oneBlock} larger`,
  );
  if (dryRun) return;
  if (!isPinningConfigured()) {
    console.error('PINATA_JWT is not set: nothing to pin with.');
    process.exit(1);
  }

  const pinning = new PinataPinningAdapter();
  const summary: Summary = { total: cids.length, pinned: 0, mismatched: [], failed: [] };
  for (const cid of cids) {
    const data = fs.readFileSync(path.join(dir, cid));
    const pinnedAs = await pinning.pin(data, cid, mimeOf(dir, cid));
    if (!pinnedAs) summary.failed.push(cid);
    else if (pinnedAs === cid) summary.pinned += 1;
    else summary.mismatched.push({ cid, pinnedAs, bytes: data.length });
    // Stay well under Pinata's request rate.
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  console.info(JSON.stringify(summary, null, 2));
  if (summary.failed.length) process.exit(1);
}

void main();
