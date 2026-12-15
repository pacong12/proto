/**
 * Referral claims trees (ADR 004, phase 2). Pure functions, no I/O.
 *
 * Each chain's GotonReferralClaims contract holds the root of a tree of (account, cumulative
 * amount in wei) leaves. Leaves are OpenZeppelin StandardMerkleTree leaves for
 * ['address','uint256']; pairs hash in sorted order, as the contract's verifier expects.
 */
import { encodeAbiParameters, keccak256, concat, getAddress, parseUnits, type Hex } from 'viem';

export interface ClaimLeaf {
  account: `0x${string}`;
  /** Cumulative reward to date, in wei of the chain's native asset. */
  amount: bigint;
}

export interface ClaimTreeEntry {
  account: `0x${string}`;
  amount: string;
  proof: Hex[];
}

/** A published (or draft) tree for one chain, as stored and served. */
export interface ClaimTree {
  chainId: number;
  /** The chain's GotonReferralClaims contract. */
  contract: `0x${string}`;
  /** Epoch the contract will hold once this root is set (previous epoch + 1). */
  epoch: number;
  root: Hex;
  /** Sum of every amount, in wei; the setRoot total. */
  total: string;
  createdAt: number;
  entries: ClaimTreeEntry[];
}

export function claimLeafHash(account: `0x${string}`, amount: bigint): Hex {
  return keccak256(
    keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'uint256' }], [account, amount])),
  );
}

function hashPair(a: Hex, b: Hex): Hex {
  return BigInt(a) < BigInt(b) ? keccak256(concat([a, b])) : keccak256(concat([b, a]));
}

/**
 * Builds the tree: leaves sorted by hash, neighbours paired level by level, an odd last node
 * carried up. Accounts must be unique; zero amounts are left out.
 */
export function buildClaimTree(leaves: readonly ClaimLeaf[]): {
  root: Hex;
  total: bigint;
  entries: ClaimTreeEntry[];
} {
  const seen = new Set<string>();
  const nodes = leaves
    .filter((l) => l.amount > 0n)
    .map((l) => {
      const account = getAddress(l.account);
      if (seen.has(account)) throw new Error(`Duplicate account ${account}`);
      seen.add(account);
      return { account, amount: l.amount, hash: claimLeafHash(account, l.amount) };
    })
    .sort((a, b) => (BigInt(a.hash) < BigInt(b.hash) ? -1 : 1));
  if (nodes.length === 0) throw new Error('A claims tree needs at least one leaf');

  const proofs: Hex[][] = nodes.map(() => []);
  // positions[i]: index of leaf i's ancestor in the current level.
  let positions = nodes.map((_, i) => i);
  let level: Hex[] = nodes.map((n) => n.hash);
  while (level.length > 1) {
    const next: Hex[] = [];
    for (let i = 0; i < level.length; i += 2) {
      next.push(i + 1 < level.length ? hashPair(level[i], level[i + 1]) : level[i]);
    }
    positions = positions.map((p, leaf) => {
      const sibling = p ^ 1;
      if (sibling < level.length) proofs[leaf].push(level[sibling]);
      return p >> 1;
    });
    level = next;
  }
  return {
    root: level[0],
    total: nodes.reduce((sum, n) => sum + n.amount, 0n),
    entries: nodes.map((n, i) => ({
      account: n.account,
      amount: n.amount.toString(),
      proof: proofs[i],
    })),
  };
}

/** The contract's check, for tests and for the API to refuse a corrupt tree. */
export function verifyClaimProof(root: Hex, account: `0x${string}`, amount: bigint, proof: Hex[]) {
  return proof.reduce(hashPair, claimLeafHash(getAddress(account), amount)) === root;
}

/**
 * An accrued reward (a float in the chain's quote units) in wei, at 12 decimals: a float carries
 * about 15 significant digits, so the last 6 of 18 would only be binary noise (0.3 -> 0.2999...89).
 */
export function rewardToWei(reward: number): bigint {
  if (!Number.isFinite(reward) || reward <= 0) return 0n;
  return parseUnits(reward.toFixed(12), 18);
}

/**
 * Next month's leaves: each account keeps at least what the previous tree gave it (the contract
 * total may never decrease, and a referrer is never owed less), and takes its new accrual if it
 * is higher. Excluded accounts are frozen at their previous amount.
 */
export function mergeClaimLeaves(
  previous: readonly ClaimTreeEntry[],
  accrued: ReadonlyMap<string, bigint>,
  excluded: ReadonlySet<string>,
): ClaimLeaf[] {
  const out = new Map<string, bigint>();
  for (const e of previous) out.set(e.account.toLowerCase(), BigInt(e.amount));
  for (const [account, amount] of accrued) {
    const key = account.toLowerCase();
    if (excluded.has(key)) continue;
    if (amount > (out.get(key) ?? 0n)) out.set(key, amount);
  }
  return [...out].map(([account, amount]) => ({ account: account as `0x${string}`, amount }));
}
