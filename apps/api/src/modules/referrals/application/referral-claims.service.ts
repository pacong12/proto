import type { Hex } from 'viem';
import type { ClaimTree, ClaimTreeEntry } from '../domain/referral-claims';
import { verifyClaimProof } from '../domain/referral-claims';
import type { FileClaimTreeStore } from '../infrastructure/file-claim-tree.store';

/** One chain's claim for an account under one tree. */
export interface AccountClaim {
  chainId: number;
  contract: `0x${string}`;
  epoch: number;
  root: Hex;
  /** Cumulative amount in wei: the `cumulativeAmount` argument of claim(), sent by `account` itself. */
  amount: string;
  proof: Hex[];
}

/**
 * Serves claims proofs from the stored trees. The two newest trees of each chain are served, so a
 * referrer can still claim under the live root while the next one waits for the Safe; the app
 * keeps the one whose root matches the contract.
 */
export class ReferralClaimsService {
  private readonly indexes = new Map<string, Map<string, ClaimTreeEntry>>();

  constructor(private readonly store: Pick<FileClaimTreeStore, 'chains' | 'latest' | 'get'>) {}

  /** A whole tree, published so anyone can check their amount against the on-chain root. */
  tree(chainId: number, epoch: number): Promise<ClaimTree | null> {
    return this.store.get(chainId, epoch);
  }

  private index(tree: ClaimTree): Map<string, ClaimTreeEntry> {
    const key = `${tree.chainId}:${tree.epoch}:${tree.root}`;
    let index = this.indexes.get(key);
    if (!index) {
      index = new Map(tree.entries.map((e) => [e.account.toLowerCase(), e]));
      this.indexes.set(key, index);
    }
    return index;
  }

  async forAccount(account: string): Promise<AccountClaim[]> {
    const key = account.toLowerCase();
    const out: AccountClaim[] = [];
    for (const chainId of await this.store.chains()) {
      for (const tree of await this.store.latest(chainId, 2)) {
        const entry = this.index(tree).get(key);
        if (!entry) continue;
        // A corrupt or hand-edited tree must not send users to a reverting transaction.
        if (!verifyClaimProof(tree.root, entry.account, BigInt(entry.amount), entry.proof))
          continue;
        out.push({
          chainId,
          contract: tree.contract,
          epoch: tree.epoch,
          root: tree.root,
          amount: entry.amount,
          proof: entry.proof,
        });
      }
    }
    return out;
  }
}
