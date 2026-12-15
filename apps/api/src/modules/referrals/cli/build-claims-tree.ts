/**
 * Builds next month's referral claims tree for one chain (ADR 004 phase 2).
 *
 *   bun run apps/api/src/modules/referrals/cli/build-claims-tree.ts \
 *     --chain 4663 --contract 0x... [--exclude 0xa,0xb] [--write]
 *
 * Reads every referrer's accrued reward from the database (same numbers as the profile card),
 * keeps each account at no less than the previous tree gave it, and prints a review summary with
 * the setRoot calldata for the Safe. Without --write nothing is saved. With --write the tree is
 * stored as the next epoch and served at /api/referrals/claims/<chain>/<epoch>.json.
 *
 * Review the top accounts for wash trading and shared funding before the Safe signs; add any
 * wallet to remove to --exclude (it keeps what earlier trees already gave it) and run again.
 */
import { encodeFunctionData, formatEther, getAddress, isAddress } from 'viem';
import { SqliteTokenRepository } from '../../../app/storage/sqlite-token.repository';
import { ReferralRewardsService } from '../application/referral-rewards.service';
import { parseWalletList } from '../domain/referral-rewards';
import { buildClaimTree, mergeClaimLeaves, rewardToWei } from '../domain/referral-claims';
import { claimTreesDir, FileClaimTreeStore } from '../infrastructure/file-claim-tree.store';

const SET_ROOT_ABI = [
  {
    type: 'function',
    name: 'setRoot',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'root', type: 'bytes32' },
      { name: 'newTotalCumulative', type: 'uint256' },
      { name: 'uri', type: 'string' },
    ],
    outputs: [],
  },
] as const;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const chainId = Number(arg('chain'));
  const contract = arg('contract') ?? '';
  if (!Number.isInteger(chainId) || chainId <= 0 || !isAddress(contract)) {
    throw new Error(
      'usage: build-claims-tree.ts --chain <id> --contract <address> [--exclude a,b] [--write]',
    );
  }
  const write = process.argv.includes('--write');
  const excluded = new Set([
    ...parseWalletList(process.env.REFERRAL_EXCLUDE),
    ...parseWalletList(arg('exclude')),
  ]);

  const repo = new SqliteTokenRepository();
  const rewards = new ReferralRewardsService({
    referrals: repo,
    excluded,
    partners: parseWalletList(process.env.REFERRAL_PARTNERS),
  });
  const accrued = new Map<string, bigint>();
  for (const referrer of (await repo.listReferrers?.()) ?? []) {
    const r = await rewards.forReferrer(referrer);
    const onChain = r.chains.find((c) => c.chainId === chainId);
    const wei = rewardToWei(onChain?.reward ?? 0);
    if (wei > 0n) accrued.set(referrer.toLowerCase(), wei);
  }

  const store = new FileClaimTreeStore(claimTreesDir());
  const [previous] = await store.latest(chainId, 1);
  if (previous && previous.contract.toLowerCase() !== contract.toLowerCase()) {
    throw new Error(`The previous tree targets ${previous.contract}, not ${contract}`);
  }
  const leaves = mergeClaimLeaves(previous?.entries ?? [], accrued, excluded);
  if (leaves.every((l) => l.amount === 0n)) {
    console.info(JSON.stringify({ chainId, message: 'No referral rewards to publish yet' }));
    return;
  }
  const tree = buildClaimTree(leaves);
  const epoch = (previous?.epoch ?? 0) + 1;
  const base = (process.env.REFERRAL_CLAIMS_URI_BASE ?? 'https://api.goton.cloud').replace(
    /\/+$/,
    '',
  );
  const uri = `${base}/api/referrals/claims/${chainId}/${epoch}.json`;
  const previousAmounts = new Map(
    (previous?.entries ?? []).map((e) => [e.account.toLowerCase(), BigInt(e.amount)]),
  );
  const increases = tree.entries
    .map((e) => ({
      account: e.account,
      amount: formatEther(BigInt(e.amount)),
      increase: BigInt(e.amount) - (previousAmounts.get(e.account.toLowerCase()) ?? 0n),
    }))
    .sort((a, b) => (b.increase > a.increase ? 1 : b.increase < a.increase ? -1 : 0));
  const previousTotal = BigInt(previous?.total ?? '0');

  console.info(
    JSON.stringify(
      {
        chainId,
        contract: getAddress(contract),
        epoch,
        root: tree.root,
        accounts: tree.entries.length,
        total: formatEther(tree.total),
        totalWei: tree.total.toString(),
        increaseSincePreviousTree: formatEther(tree.total - previousTotal),
        fundingNote:
          'Before setRoot the contract must hold totalWei minus its totalClaimed(); send the difference from the Safe first.',
        uri,
        safeTransaction: {
          to: getAddress(contract),
          value: '0',
          data: encodeFunctionData({
            abi: SET_ROOT_ABI,
            functionName: 'setRoot',
            args: [tree.root, tree.total, uri],
          }),
        },
        reviewTop: increases
          .slice(0, 20)
          .map((x) => ({
            account: x.account,
            cumulative: x.amount,
            increase: formatEther(x.increase),
          })),
        written: write,
      },
      null,
      2,
    ),
  );

  if (write) {
    const file = await store.save({
      chainId,
      contract: getAddress(contract),
      epoch,
      root: tree.root,
      total: tree.total.toString(),
      createdAt: Date.now(),
      entries: tree.entries,
    });
    console.info(`Saved ${file}`);
  }
  repo.close();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
