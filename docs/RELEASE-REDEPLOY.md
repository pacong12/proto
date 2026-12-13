# Release redeploy checklist

The launch release replaces every contract and starts with no tokens. The contracts deployed
before it (owner `0x555C…b0c2`, keeper `0x13cE…73c1`) were for testing; nothing from them carries
over. Work through the steps in order: several settings are immutable once deployed.

## Status (checked on-chain 2026-12-13 ET)

The launch redeploy finished on 2026-12-08. Ticked below: what was read on-chain on 2026-12-13
(owners, pending owners, hook wiring). Steps that cannot be read from the chain stay unticked;
tick them when you confirm them. Open from this list: the emergency guardian (GT-04,
[KEY-CUSTODY.md](./KEY-CUSTODY.md)). For the next redeploy, copy this checklist and clear the
ticks.

## 1. Keys and owners

- [ ] New deployer key, kept in a Foundry keystore (`cast wallet import deployer --interactive`)
      or on a hardware wallet. Never in `.env`. Fund it with only what the deploy costs (see
      "Gas and funding" below). The same address can deploy on every chain.
- [x] Safe multisig on each chain with hardware-wallet signers. It becomes every owner and the
      default treasury (`OWNER_SAFE`).
- [x] New keeper key for the API; it only pays gas. Prepared on the VPS (`0xBD9b…88E3`) as a
      Docker secret file (`KEEPER_PRIVATE_KEY_FILE_HOST`); see `docs/KEEPER.md`.
- [ ] Optional incident-response guardian (`EMERGENCY_GUARDIAN`). On the factory it can pause
      launches and curve buys, never exits or graduation; on the hook it pauses every pool swap,
      sells included, for at most 3 days. Not set on any chain yet (GT-04).

### Gas and funding

Simulated on 2026-12-05 with `forge script` (no broadcast) against each mainnet RPC, at the gas price
forge estimated then. Prices used: ETH $1,367, HYPE $58.07; Arc pays gas in native USDC.

| Script                             | Robinhood Chain (4663)     | Arc (5042)               | Elysium (99901)            |
| ---------------------------------- | -------------------------- | ------------------------ | -------------------------- |
| Main stack (`Deploy<Chain>.s.sol`) | 21.09M gas, 0.00087 ETH    | 16.34M gas, 0.82 USDC    | 16.19M gas, 0.0162 HYPE    |
| `DeployLimitOrders.s.sol`          | 2.62M gas, 0.00011 ETH     | 2.62M gas, 0.13 USDC     | 2.62M gas, 0.0026 HYPE     |
| `DeployTeamSplitterFactory.s.sol`  | 1.08M gas, 0.00004 ETH     | 1.08M gas, 0.05 USDC     | 1.08M gas, 0.0011 HYPE     |
| **Total**                          | **24.79M gas, 0.0010 ETH** | **20.04M gas, 1.0 USDC** | **19.89M gas, 0.020 HYPE** |
| Gas price at the time              | 0.041 gwei                 | 50 gwei                  | 1 gwei                     |

Suggested balances before the switch (the deployer gets about five times its estimate as headroom
for a gas spike or a repeated transaction):

| Wallet                                       | Robinhood Chain     | Arc                | Elysium               |
| -------------------------------------------- | ------------------- | ------------------ | --------------------- |
| New deployer                                 | 0.005 ETH           | 5 USDC             | 0.1 HYPE              |
| The Safe signer that executes                | 0.0005 ETH          | 0.5 USDC           | 0.01 HYPE             |
| `0x555C…b0c2` (hands the old contracts over) | 0.0003 ETH          | 0.3 USDC           | 0.005 HYPE (optional) |
| Keeper `0xBD9b…88E3`, topped up to           | 0.002 ETH           | 2 USDC             | 0.1 HYPE              |
| **Total per chain**                          | **about 0.007 ETH** | **about 5.8 USDC** | **about 0.2 HYPE**    |

About $27 in all. Only one Safe signer sends transactions; the others sign on their hardware wallets
and need no balance. The old Elysium contracts have no launches, so handing them to the Safe is
optional. Re-run the simulations right before the deploy: gas prices move, and the contracts may
have grown since this table.

```bash
cd contracts
# Export PRIVATE_KEY first; any throwaway test key works because nothing is broadcast.
ALLOW_EOA_OWNER=true PROTOCOL_FEE_RECIPIENT=<treasury> \
  forge script script/robinhood/DeployRobinhoodV2.s.sol --rpc-url https://rpc.mainnet.chain.robinhood.com
# Same for script/arc/DeployArc.s.sol (https://rpc.mainnet.arc.io) and
# script/elysium/DeployElysium.s.sol (https://rpc.elysium.kinetiq.xyz); then DeployLimitOrders
# (HOOK, ROUTER, and CURVE_FACTORY on Robinhood) and DeployTeamSplitterFactory on each chain.
```

Read the "Estimated amount required" line; it is in the chain's native unit (ETH, USDC or HYPE).

## 2. Contracts

Exact commands for every step below, including the Safe and the ownership handover:
`docs/CONTRACT-DEPLOY-RUNBOOK.md`.

Dry-run each script on a fork first (`--fork-url … --sender <deployer>`), then broadcast with
`--account deployer` (keystore) or `--ledger`.

- [ ] Robinhood Chain: `OWNER_SAFE=… forge script script/robinhood/DeployRobinhoodV2.s.sol`.
      `LaunchpadV2Factory.protocolFeeRecipient` is **immutable**; check the logged fee recipient
      before broadcasting.
- [ ] Arc: `OWNER_SAFE=… forge script script/arc/DeployArc.s.sol`.
- [ ] Elysium: `OWNER_SAFE=… forge script script/elysium/DeployElysium.s.sol`. With a Safe as
      hook admin, the script logs the `setFactory` and `setGuardian` calls the Safe must make.
- [ ] Limit orders, per chain, with the addresses just deployed (no defaults on purpose):
      `CURVE_FACTORY=… ROUTER=… HOOK=… forge script script/DeployLimitOrders.s.sol`
      (Arc: no `CURVE_FACTORY`; USDC and its 1e12 scale are picked from the chain id).
- [ ] Team splitter factory per chain: `script/DeployTeamSplitterFactory.s.sol`.
- [x] The Safe calls `acceptOwnership()` on the Robinhood factory, graduator, buyback and vesting
      vault, on the Arc factory, buyback and vesting vault, and on the Elysium factory, buyback and
      vesting vault. Until then the deployer is still the owner.
- [x] The Safe, which is the hook admin on every chain, calls `hook.setFactory` (Robinhood: the
      graduator; Arc and Elysium: the factory). Graduation (Robinhood) and launches (Arc, Elysium)
      revert until it does.
- [ ] Verify the contracts on the explorers. Both chains use Blockscout, which imports Sourcify:
      run `bash scripts/verify-sourcify.sh <chainId> <address> <path:Contract>` in `contracts/`
      from the deploy commit for each contract (constructor arguments are read from the creation
      transaction).

## 3. Addresses in the apps

Update the defaults in `packages/shared-types/src/chains/robinhood.ts` and `arc.ts`, so nothing
can fall back to the previous stack. Env vars override them (`ROBINHOOD_FACTORY_V2_ADDRESS`,
`ROBINHOOD_GRADUATOR`, `ROBINHOOD_V4_HOOK`, `ROBINHOOD_V4_ROUTER`, `ROBINHOOD_V4_BUYBACK`,
`ROBINHOOD_LIMIT_ORDERS`, `ROBINHOOD_TEAM_SPLITTER_FACTORY`, and the `ARC_*` equivalents), with a
`VITE_` prefix for the frontend build.

- [ ] A new `GotonLimitOrders` does not take over the old one's open orders: add the old address
      to `limitOrdersPrevious` (or `ROBINHOOD_LIMIT_ORDERS_PREVIOUS`, comma-separated, oldest
      first), so the API keeps indexing and filling those orders and owners can cancel them.
- [ ] Defaults updated and `bun nx run-many -t test typecheck` passes.
- [ ] There is no start-block setting: an empty database indexes from the chain head minus
      `INDEXER_MAX_BLOCK_RANGE` (2,000 blocks, about 3.5 minutes on Robinhood Chain). Start the API
      before the first launch, or recover earlier launches with `POST /api/admin/backfill`.

## 4. API (VPS)

- [ ] Back up `/app/data/proto.sqlite`, then start from an empty database (tokens, trades, candles,
      limit orders and the indexer cursors). The site, the sitemap and the keepers read tokens
      from it, so old test tokens would otherwise stay listed.
- [ ] `TRUST_PROXY=true`: nginx only accepts Cloudflare, so without it every visitor shares the
      nginx address and one client can exhaust everyone's rate limit.
- [ ] `KEEPER_PRIVATE_KEY` (new key), `SESSION_SECRET`, `DEVOPS_AUTH_TOKEN`, `ADMIN_SECRET` set.

## 5. Order of the switch

1. Contracts deployed and owned by the Safe (sections 1–2).
2. API with the new addresses and an empty database.
3. Frontend with the new addresses, **together with** the API: taxed launches call
   `launchTokenV2WithConfig`, which only the new Robinhood factory has, and image uploads need the
   frontend's type fix before the API's content check.
4. Smoke checks: `bun scripts/smoke.ts` (18 checks), one launch with tax and split on each chain,
   a curve buy, sell and graduation on Robinhood Chain.
5. Verify the first launch of each new factory: its token (`src/core/LaunchpadToken.sol:LaunchpadToken`)
   and, on Robinhood Chain, its curve (`src/core/BondingCurve.sol:BondingCurve`), with
   `contracts/scripts/verify-sourcify.sh`. Blockscout only borrows the ABI of a contract with the
   same bytecode, so every later launch must be submitted too: the API does that within minutes
   through Sourcify's similarity search (`[SourceVerify]` in its log, `SOURCE_VERIFY_INTERVAL_MS`).
   Check that the second launch shows as verified.

## 6. Retire the testing stack

- [ ] Move what is left in `0x555C…b0c2` and `0x13cE…73c1`, then delete them from `.env` and the VPS.
- [ ] Re-submit `https://goton.fun/sitemap.xml` in Search Console; old `/token/…` pages now 404.
