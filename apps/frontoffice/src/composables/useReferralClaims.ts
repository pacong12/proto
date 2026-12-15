import { ref, watch, type Ref } from 'vue';
import { SUPPORTED_CHAINS, type NetworkConfig } from '@goton/shared-types';
import { getPublicClient } from '@/lib/viem-client';
import { fetchReferralClaimProofs, type ReferralClaimProof } from '@/lib/referral';
import { runWalletAction, sendWalletTransaction } from '@/lib/wallet-tx';
import { useWallet } from '@/composables/useWallet';

/** The part of GotonReferralClaims the app calls. */
export const referralClaimsAbi = [
  {
    type: 'function',
    name: 'claim',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'cumulativeAmount', type: 'uint256' },
      { name: 'proof', type: 'bytes32[]' },
    ],
    outputs: [{ name: 'amount', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'claimed',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'merkleRoot',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'bytes32' }],
  },
  {
    type: 'function',
    name: 'paused',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'bool' }],
  },
] as const;

/** A chain where the account has (or will have) referral rewards to claim. */
export interface ReferralClaimState {
  network: NetworkConfig;
  /** Proof under the root that is live on-chain; null while the newest tree awaits the Safe. */
  live: ReferralClaimProof | null;
  /** Claimable now, in wei: the live cumulative amount minus what was already paid. */
  claimable: bigint;
  /** Already paid out, in wei. */
  claimed: bigint;
  paused: boolean;
  /** A newer tree is published but its root is not on-chain yet. */
  pendingNext: boolean;
}

/**
 * Referral reward claims on every chain: the API serves proofs under the two newest trees, and
 * the contract decides which root is live. Only the wallet that earned the rewards can claim them,
 * and the contract pays that wallet.
 */
export function useReferralClaims(account: Ref<`0x${string}` | null>) {
  const states = ref<ReferralClaimState[]>([]);
  const loading = ref(false);
  const busy = ref(false);
  const error = ref<string | null>(null);
  const { switchOrAddNetwork } = useWallet();
  let requestId = 0;

  async function load() {
    const id = ++requestId;
    const wallet = account.value;
    if (!wallet) {
      states.value = [];
      return;
    }
    loading.value = true;
    try {
      const proofs = await fetchReferralClaimProofs(wallet);
      const byChain = new Map<number, ReferralClaimProof[]>();
      for (const p of proofs) byChain.set(p.chainId, [...(byChain.get(p.chainId) ?? []), p]);

      const next = await Promise.all(
        [...byChain].map(async ([chainId, list]): Promise<ReferralClaimState | null> => {
          const network = SUPPORTED_CHAINS[chainId];
          if (!network) return null;
          const contract = list[0].contract;
          try {
            const client = getPublicClient(chainId);
            const [root, claimed, paused] = await Promise.all([
              client.readContract({
                address: contract,
                abi: referralClaimsAbi,
                functionName: 'merkleRoot',
              }),
              client.readContract({
                address: contract,
                abi: referralClaimsAbi,
                functionName: 'claimed',
                args: [wallet],
              }),
              client.readContract({
                address: contract,
                abi: referralClaimsAbi,
                functionName: 'paused',
              }),
            ]);
            const live = list.find((p) => p.root.toLowerCase() === root.toLowerCase()) ?? null;
            const amount = live ? BigInt(live.amount) : 0n;
            const newest = list.reduce((a, b) => (b.epoch > a.epoch ? b : a));
            return {
              network,
              live,
              claimable: amount > claimed ? amount - claimed : 0n,
              claimed,
              paused,
              pendingNext: newest.root.toLowerCase() !== root.toLowerCase(),
            };
          } catch {
            // The contract is not reachable (or not deployed yet): nothing to claim from here.
            return null;
          }
        }),
      );
      if (id !== requestId) return;
      states.value = next.filter((s): s is ReferralClaimState => s !== null);
    } finally {
      if (id === requestId) loading.value = false;
    }
  }

  function claim(state: ReferralClaimState) {
    return runWalletAction({ busy, error }, async () => {
      const live = state.live;
      const wallet = account.value;
      if (!live || !wallet || state.claimable === 0n) throw new Error('Nothing to claim yet');
      await switchOrAddNetwork(state.network);
      const hash = await sendWalletTransaction(state.network, ({ walletClient, account: from }) => {
        // The contract pays msg.sender against its own leaf, so the signing wallet must be the
        // wallet the proof belongs to.
        if (from.toLowerCase() !== wallet.toLowerCase()) {
          throw new Error('Switch to the wallet that earned these rewards and retry.');
        }
        return walletClient.writeContract({
          address: live.contract,
          abi: referralClaimsAbi,
          functionName: 'claim',
          args: [BigInt(live.amount), live.proof],
          account: from,
          chain: walletClient.chain,
        });
      });
      await load();
      return hash;
    });
  }

  watch(account, () => void load(), { immediate: true });

  return { states, loading, busy, error, claim, reload: load };
}
