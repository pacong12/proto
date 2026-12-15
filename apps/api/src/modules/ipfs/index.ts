import { IpfsService } from './application/ipfs.service';
import { LocalFileStore } from './infrastructure/local-file.store';
import { isPinningConfigured, PinataPinningAdapter } from './infrastructure/pinata-pinning.adapter';
import { logger } from '../../core/logging/structured-logger';
import { PublicGatewayFetcher } from './infrastructure/public-gateway.fetcher';

export * from './application/ipfs.service';
export * from './application/upload-guard';
export { uploadDiskFreeBytes } from './infrastructure/local-file.store';
export { isPinningConfigured } from './infrastructure/pinata-pinning.adapter';
export * from './presentation/ipfs.controller';
export { generateDeterministicCid, verifyCidContent } from './domain/cid';

/** The IPFS service on local disk, Pinata and the public gateways. */
export function createIpfsService(): IpfsService {
  if (process.env.NODE_ENV === 'production' && !isPinningConfigured()) {
    // Without pinning, logos get a CID no IPFS node holds: they show on goton.fun only, and are
    // blank on Pons, DexScreener, GMGN, wallets and explorers.
    logger.error(
      '[IPFS] PINATA_JWT is not set: uploads are not pinned and token logos will not load outside goton.fun',
    );
  }
  return new IpfsService(
    new LocalFileStore(),
    new PinataPinningAdapter(),
    new PublicGatewayFetcher(),
  );
}
export * from './presentation/ipfs.routes';
