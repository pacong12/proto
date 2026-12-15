import type { PinningPort } from '../domain/ports/ipfs-storage.port';
import { logger, errorContext } from '../../../core/logging/structured-logger';

/** True when uploads can be pinned on IPFS (PINATA_JWT is set). */
export function isPinningConfigured(): boolean {
  return Boolean(process.env.PINATA_JWT?.trim());
}

/**
 * Pins uploads with Pinata when PINATA_JWT is set.
 *
 * It asks for CIDv1: for a file of one block (up to 256 KiB) that is the same raw CID the API
 * derives itself, so a logo pinned later still matches the `ipfs://` URI a token launched with.
 */
export class PinataPinningAdapter implements PinningPort {
  async pin(data: Buffer, fileName: string, mimeType: string): Promise<string | null> {
    const pinataJwt = process.env.PINATA_JWT?.trim();
    if (!pinataJwt) return null;
    try {
      const formData = new FormData();
      formData.append('file', new Blob([new Uint8Array(data)], { type: mimeType }), fileName);
      formData.append('pinataMetadata', JSON.stringify({ name: fileName }));
      formData.append('pinataOptions', JSON.stringify({ cidVersion: 1 }));

      const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
        method: 'POST',
        headers: { Authorization: `Bearer ${pinataJwt}` },
        body: formData,
      });
      if (!response.ok) {
        logger.warn('[IPFS] Pinata upload failed', {
          statusCode: response.status,
          body: (await response.text()).slice(0, 300),
        });
        return null;
      }
      const body = (await response.json()) as { IpfsHash?: string };
      return body?.IpfsHash || null;
    } catch (err) {
      logger.warn(
        '[IPFS] Pinata network error, falling back to deterministic CID',
        errorContext(err),
      );
      return null;
    }
  }
}
