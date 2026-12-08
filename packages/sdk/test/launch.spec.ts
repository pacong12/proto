import { describe, expect, it, vi } from 'vitest';
import type { PublicClient, WalletClient } from 'viem';
import { arc, robinhood } from '../src/chains';
import { launchToken, validateLaunch, type LaunchParams } from '../src/launch';

const USER = '0x4444444444444444444444444444444444444444' as const;
const base: LaunchParams = { name: 'Test', symbol: 'TEST', logo: 'ipfs://logo' };

describe('validateLaunch', () => {
  it('needs a tax on in-pool chains but not on the curve', () => {
    expect(() => validateLaunch(arc, base, 1n, 0, 0)).toThrow(/tax above 0/);
    expect(() => validateLaunch(robinhood, base, 0n, 0, 0)).not.toThrow();
  });

  it('caps the tax at 10%', () => {
    expect(() => validateLaunch(robinhood, base, 0n, 1_001, 0)).toThrow(/buyTaxBps/);
  });

  it('needs a split that adds up to 10000 bps', () => {
    const split = { holdersBps: 5_000, burnBps: 0, creatorBps: 4_000, liquidityBps: 0 };
    expect(() => validateLaunch(robinhood, { ...base, split }, 0n, 0, 0)).toThrow(/10000/);
  });

  it('needs a prebuy to vest', () => {
    const vesting = { cliffSeconds: 0n, durationSeconds: 1n };
    expect(() => validateLaunch(robinhood, { ...base, vesting }, 0n, 0, 0)).toThrow(/prebuy/);
  });
});

describe('launchToken', () => {
  function clients(reads: Record<string, unknown>) {
    const client = {
      readContract: vi.fn(
        async ({ functionName }: { functionName: string }) => reads[functionName],
      ),
      waitForTransactionReceipt: vi.fn(),
    } as unknown as PublicClient;
    const wallet = {
      account: { address: USER, type: 'json-rpc' },
      chain: { id: arc.chainId },
      writeContract: vi.fn(),
    } as unknown as WalletClient & { writeContract: ReturnType<typeof vi.fn> };
    return { client, wallet };
  }

  it('rejects an Arc prebuy under the live minimum before signing', async () => {
    const { client, wallet } = clients({
      launchFee: 0n,
      minPrebuy: 4_500_000n,
      nativeScale: 10n ** 12n,
    });

    await expect(
      launchToken(wallet, client, arc, { ...base, buyTaxBps: 100, prebuy: 4n * 10n ** 18n }),
    ).rejects.toThrow(/at least 4500000000000000000 wei/);
    expect(wallet.writeContract).not.toHaveBeenCalled();
  });

  it('rejects an Arc prebuy that is not a whole USDC unit', async () => {
    const { client, wallet } = clients({
      launchFee: 0n,
      minPrebuy: 4_500_000n,
      nativeScale: 10n ** 12n,
    });

    await expect(
      launchToken(wallet, client, arc, { ...base, buyTaxBps: 100, prebuy: 5n * 10n ** 18n + 1n }),
    ).rejects.toThrow(/multiple of/);
  });
});
