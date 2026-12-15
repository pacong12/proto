import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  buildClaimTree,
  claimLeafHash,
  FileClaimTreeStore,
  mergeClaimLeaves,
  ReferralClaimsService,
  rewardToWei,
  verifyClaimProof,
  type ClaimTree,
} from '../src/modules/referrals';
import { server } from '../src/server';

const addr = (n: number) => `0x${n.toString(16).padStart(40, '0')}` as `0x${string}`;
const CONTRACT = addr(0xc0);

describe('claims tree', () => {
  it('hashes leaves exactly as Solidity does (cast reference)', () => {
    // cast keccak $(cast keccak $(cast abi-encode "f(address,uint256)" 0x..01 1000))
    expect(claimLeafHash(addr(1), 1000n)).toBe(
      '0xe2ad525aaaf1fb7709959cc06e210437a97f34a5833e3a5c90d2099c5373116a',
    );
  });

  it('gives every account a proof that verifies, for any tree size', () => {
    for (const n of [1, 2, 3, 5, 8, 13]) {
      const leaves = Array.from({ length: n }, (_, i) => ({
        account: addr(i + 1),
        amount: BigInt(i + 1) * 10n ** 15n,
      }));
      const tree = buildClaimTree(leaves);
      expect(tree.entries).toHaveLength(n);
      expect(tree.total).toBe(leaves.reduce((s, l) => s + l.amount, 0n));
      for (const e of tree.entries) {
        expect(verifyClaimProof(tree.root, e.account, BigInt(e.amount), e.proof)).toBe(true);
        expect(verifyClaimProof(tree.root, e.account, BigInt(e.amount) + 1n, e.proof)).toBe(false);
      }
    }
  });

  it('drops zero amounts and rejects duplicates or an empty tree', () => {
    const tree = buildClaimTree([
      { account: addr(1), amount: 0n },
      { account: addr(2), amount: 5n },
    ]);
    expect(tree.entries.map((e) => e.account)).toEqual([addr(2)]);
    expect(() =>
      buildClaimTree([
        { account: addr(1), amount: 1n },
        { account: addr(1), amount: 2n },
      ]),
    ).toThrow(/Duplicate/);
    expect(() => buildClaimTree([{ account: addr(1), amount: 0n }])).toThrow(/at least one/);
  });

  it('converts rewards to wei, rounding down and ignoring bad values', () => {
    expect(rewardToWei(0.001)).toBe(10n ** 15n);
    expect(rewardToWei(1.5)).toBe(15n * 10n ** 17n);
    expect(rewardToWei(0.3)).toBe(3n * 10n ** 17n);
    expect(rewardToWei(0)).toBe(0n);
    expect(rewardToWei(-1)).toBe(0n);
    expect(rewardToWei(Number.NaN)).toBe(0n);
  });

  it('never lowers an amount from the previous tree and freezes excluded wallets', () => {
    const previous = [
      { account: addr(1), amount: '100', proof: [] },
      { account: addr(2), amount: '100', proof: [] },
    ];
    const accrued = new Map([
      [addr(1), 150n],
      [addr(2), 400n],
      [addr(3), 50n],
      [addr(4), 70n],
    ]);
    const merged = mergeClaimLeaves(previous, accrued, new Set([addr(2), addr(4)]));
    expect(Object.fromEntries(merged.map((l) => [l.account, l.amount]))).toEqual({
      [addr(1)]: 150n,
      [addr(2)]: 100n,
      [addr(3)]: 50n,
    });
    // A lower accrual (a referee later excluded by the team) keeps the earlier amount.
    const lower = mergeClaimLeaves(previous, new Map([[addr(1), 10n]]), new Set());
    expect(lower.find((l) => l.account === addr(1))?.amount).toBe(100n);
  });
});

describe('ReferralClaimsService with stored trees', () => {
  let dir = '';
  afterAll(() => (dir ? rm(dir, { recursive: true, force: true }) : undefined));

  const treeFor = (epoch: number, amounts: Array<[`0x${string}`, bigint]>): ClaimTree => {
    const built = buildClaimTree(amounts.map(([account, amount]) => ({ account, amount })));
    return {
      chainId: 4663,
      contract: CONTRACT,
      epoch,
      root: built.root,
      total: built.total.toString(),
      createdAt: 0,
      entries: built.entries,
    };
  };

  it('serves the account proof under the two newest trees and the full tree', async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'claims-'));
    const store = new FileClaimTreeStore(dir);
    await store.save(treeFor(1, [[addr(1), 10n]]));
    await store.save(
      treeFor(2, [
        [addr(1), 20n],
        [addr(2), 5n],
      ]),
    );
    await store.save(
      treeFor(3, [
        [addr(1), 30n],
        [addr(2), 5n],
      ]),
    );
    await expect(store.save(treeFor(3, [[addr(1), 1n]]))).rejects.toThrow(/already exists/);

    const service = new ReferralClaimsService(store);
    const claims = await service.forAccount(addr(1).toUpperCase().replace('0X', '0x'));
    expect(claims.map((c) => [c.epoch, c.amount])).toEqual([
      [3, '30'],
      [2, '20'],
    ]);
    expect(claims[0].contract).toBe(CONTRACT);
    expect(verifyClaimProof(claims[0].root, addr(1), 30n, claims[0].proof)).toBe(true);
    expect(await service.forAccount(addr(9))).toEqual([]);
    expect((await service.tree(4663, 1))?.total).toBe('10');
    expect(await service.tree(4663, 9)).toBeNull();
  });

  it('skips an entry whose proof does not match its tree', async () => {
    const store = new FileClaimTreeStore(await mkdtemp(path.join(tmpdir(), 'claims-')));
    const tree = treeFor(1, [
      [addr(1), 10n],
      [addr(2), 20n],
    ]);
    tree.entries[0].amount = '999';
    await store.save(tree);
    const service = new ReferralClaimsService(store);
    const bad = tree.entries[0].account;
    expect(await service.forAccount(bad)).toEqual([]);
  });
});

describe('GET /api/referrals/claims', () => {
  it('rejects a bad account and returns no claims for an unknown one', async () => {
    const bad = await server.fetch(
      new Request('http://localhost:3001/api/referrals/claims?account=0x1'),
    );
    expect(bad.status).toBe(400);
    const res = await server.fetch(
      new Request(`http://localhost:3001/api/referrals/claims?account=${addr(7)}`),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.claims).toEqual([]);
    const missing = await server.fetch(
      new Request('http://localhost:3001/api/referrals/claims/4663/999999.json'),
    );
    expect(missing.status).toBe(404);
  });
});
