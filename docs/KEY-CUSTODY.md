# Key Custody Runbook

The protocol owner key `0x555C0456641d5ff4Fb47E24D6472b4a16aC1b0c2` is a single EOA whose private
key sits in a local `.env` (`PRIVATE_KEY`). Anyone who copies that file controls the contracts below.
This runbook moves ownership to a Safe multisig and keeps hot keys limited to jobs that cannot move
funds.

## Status 2026-12-08: the launch stack is owned by the Safe

Every chain was redeployed behind the Safe `0xCdE0e8c83D44ACd96636567027637CaC065A043a` (2-of-3,
the same address on Robinhood Chain, Arc and Elysium). The Safe accepted ownership of every factory,
graduator, buyback and vesting vault, is the immutable admin of every hook (pause, guardian,
`setFactory`), and is the protocol fee recipient. The deployer `0xBc42…f0F4` holds no role. Current
addresses: `packages/shared-types/src/chains/` and `docs/RELEASE-REDEPLOY.md`.

## Pauses and the emergency guardian

There are two different pauses. They stop different things:

| Pause                                   | Who can pause               | Who can unpause   | What stops                                         | What stays open                                 | Limit                                                                         |
| --------------------------------------- | --------------------------- | ----------------- | -------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------- |
| Factory (`EmergencyPause`, every chain) | Owner (Safe), guardian      | Owner (Safe)      | New launches; bonding-curve buys (Robinhood Chain) | Curve sells, pool swaps, graduation, fee claims | None: stays paused until the Safe unpauses                                    |
| Hook (`GotonV4Hook.pause`, every chain) | Hook admin (Safe), guardian | Hook admin (Safe) | **Every swap in every Goton pool, sells included** | Bonding-curve buys and sells, fee claims        | Lapses after 3 days; the next pause can start 3 days after that scheduled end |

Use the factory pause first: it contains an exploit in the launch or curve path without trapping
anyone. Use the hook pause only when the pools themselves are being drained, and say publicly that
trading is halted and when it resumes. The public FAQ states both limits.

**Guardian (GT-04):** the chosen guardian is Safe signer A,
`0x35cE10cdDD07Cf8f1Bf478a3891186e1380b2C04` (decided 2026-12-13). Until the transactions below are
executed, `guardian()` is still `0x0` on all six contracts and only the Safe can pause.

Signer A already executes the Safe's transactions and holds gas on every chain, so it can pause in
one transaction. The cost is that one key now has two roles:

- **If A leaks:** the attacker still needs a second signer to move anything through the Safe. But
  they can pause every factory, and they can stop all swaps on a chain for 3 days, then do it again
  after each 3-day cooldown.
- **Response:** the other two signers call `setGuardian(0x0)` on the affected contracts, unpause,
  and replace A as a Safe owner.

Move the guardian to a dedicated wallet once there is someone on call to hold it.

The Safe sets the guardian on the factory and the hook of each chain in one transaction (two calls
through MultiSendCallOnly), with `scripts/safe/safe-tx.sh`: compute the hash, each of two signers
signs it, then anyone executes it (see the script header). Each hash commits to the Safe's nonce on
that chain. These were computed at nonce 1 on 2026-12-13; recompute them if any other Safe
transaction executes first:

| Chain           | Calls                                            | Safe transaction hash (nonce 1)                                      |
| --------------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| Robinhood Chain | `setGuardian(A)` on `0xc705…bA64`, `0x02c6…20CC` | `0x600d6a5f2c3f1ce5eb2e7c7c9657e39cc981b63ab67423f8b69fb8bfeb6df597` |
| Arc             | `setGuardian(A)` on `0x7348…C4b0`, `0x02c6…20CC` | `0xfc1fd04d32da9fa537fe2c590c63dcd8d9fcbde43fa35f73350a333f7ab2bb22` |
| Elysium         | `setGuardian(A)` on `0xf08b…5E51`, `0x0bEE…20Cc` | `0x04fa8e16da7d4215b00210e17bcefc75df9672214ca2ec1f1208725934a13028` |

```bash
G=0x35cE10cdDD07Cf8f1Bf478a3891186e1380b2C04
SAFE=0xCdE0e8c83D44ACd96636567027637CaC065A043a
SET="setGuardian(address)"
scripts/safe/safe-tx.sh hash --rpc-url https://rpc.mainnet.chain.robinhood.com --safe $SAFE \
  --call 0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64:$(cast calldata "$SET" $G) \
  --call 0x02c618481f48159AA40C7D081B387056D0df20CC:$(cast calldata "$SET" $G)
scripts/safe/safe-tx.sh hash --rpc-url https://rpc.mainnet.arc.io --safe $SAFE \
  --call 0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0:$(cast calldata "$SET" $G) \
  --call 0x02c618481f48159AA40C7D081B387056D0df20CC:$(cast calldata "$SET" $G)
scripts/safe/safe-tx.sh hash --rpc-url https://rpc.elysium.kinetiq.xyz --safe $SAFE \
  --call 0xf08b4B11568d4ca962e8C71A1B28d6051b405E51:$(cast calldata "$SET" $G) \
  --call 0x0bEEbD2FF17C13943cB33a0249F7ae357786e0Cc:$(cast calldata "$SET" $G)
# Then, per chain: two signers run `safe-tx.sh sign --hash <hash> -- --ledger`, and A runs
# `safe-tx.sh exec ... --sig A:<sig> --sig B:<sig> -- --ledger` with the same --call list.
```

**Rehearsal:** `scripts/safe/rehearse-guardian.sh robinhood|arc|elysium 0x35cE…2C04` runs on a
local anvil fork of each chain. It impersonates the Safe, sets the guardian, has the guardian
pause, checks that the guardian cannot unpause or change the guardian, and has the Safe unpause.
It passed on all three chains on 2026-12-13. Never rehearse on mainnet: `GotonV4Hook.unpause()`
keeps the cooldown, so a real hook pause blocks the next one for up to six days.

Afterwards `cast call <factory or hook> "guardian()(address)" --rpc-url <rpc>` must return `$G` on
all six contracts.

The guardian can only pause; it can never unpause, move funds or change fees. The incident steps
are in [INCIDENT-RUNBOOK.md](./INCIDENT-RUNBOOK.md).

The section below describes the previous, EOA-owned testing stack. Those contracts are retired: the
app no longer points at them, and the old limit-order contracts are kept only so open orders can be
filled or cancelled (`limitOrdersPrevious`).

## What the owner key controlled (Robinhood Chain, read on-chain 2026-10-18)

The v4 stacks were deployed with the EOA as owner (`ALLOW_EOA_OWNER=true`) for testing, on
Robinhood Chain and on Arc (LaunchpadV2FactoryArc `0xd7Bf86061CC5637b2b854d61007f8fD7CD6f0980`,
GotonV4Buyback `0xb0C5fCBf9D0326cA2Ed0b2C49c5E754f36c78AFd`). Hand them to
the Safe with the same two-step flow as section 2 before real volume arrives.

| Contract                                                  | Address                                      | Owner-only powers                                                                                                | Impact if the key leaks                                                                               |
| --------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| LaunchpadV2Factory (v4 graduation, live since 2026-10-18) | `0x0b85876120e797Ca19655C0B81a0C25573f3Fc18` | `setLaunchFee` (capped at 0.01 ETH), `pause`/`unpause`, `emergencyWithdrawFromCurve`, `transferOwnership`        | Raises the launch fee to the cap, pauses new launches and buys (exits stay open)                      |
| GotonV4Graduator                                          | `0xaEF6Fff944007b94a51F37e82cf5235fDBF9b771` | `setRecipients`, `setDefaultSplit`, `setLauncher`, `transferOwnership`                                           | Redirects the protocol share of LP fees for future graduations; graduated liquidity stays locked      |
| GotonV4Buyback                                            | `0x240547f435Fe98B8B3F14036936D3a3e0EE87213` | `setMaxDeviationTicks` (bounded), `transferOwnership`                                                            | Loosens the TWAP guard within its bounds                                                              |
| LaunchpadV2Factory (legacy, pre-v4 build)                 | `0x9f1fAf78adE92C994AB188452338b45c52800748` | `setLaunchFee` (no cap), `migrateCurveToV4(curve, recipient)`, `emergencyWithdrawFromCurve`, `transferOwnership` | Sends the ETH and tokens of every **graduated** curve to any address (no delay); unlimited launch fee |
| LiquidityLocker                                           | `0x7A1AD6AD30B1c9e276eD80a853E8dA897fE5D63E` | `setProtocolFeeRecipient`, `setHolderFeeDistributor`, `transferOwnership`                                        | Redirects protocol fees and the holders' fee stream                                                   |
| Protocol fee recipient                                    | same EOA                                     | Receives launch fees and the 1% curve fee                                                                        | Fees received so far and in future                                                                    |

The live factory's fee recipient has no setter, so curve fees from that factory keep going to the
EOA. Sweep that balance to the Safe regularly until the next factory deployment, which sends fees to
the Safe directly.

No curve has graduated yet (6 launches, 0.000099 ETH in curves), so the exposure today is small. It
grows with the first graduation (4.2 ETH per curve).

## Target setup

| Role                                                          | Holder                                   | Can move funds                                                  |
| ------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------- |
| Owner of factories, graduator, buyback, locker; fee recipient | Safe, 2-of-3, owners on hardware wallets | Yes, with 2 signatures                                          |
| Emergency guardian (`EMERGENCY_GUARDIAN`)                     | Hot key                                  | No: it can only pause; unpause is owner-only                    |
| Keeper (`KEEPER_PRIVATE_KEY`)                                 | Hot key on the VPS, as a Docker secret   | No: gas only, every call is permissionless                      |
| Deployer                                                      | Throwaway key per deployment             | No: hands ownership to the Safe in the deploy transaction batch |

The keeper key reaches the API as a Docker secret file (`/run/secrets/keeper_private_key`), so it
never appears in the container environment, `docker inspect` or the VPS `.env`. On the VPS it
lives in `/home/deploy/secrets/keeper_private_key` (mode 0400, owner deploy, uid 1000) and `.env`
holds only `KEEPER_PRIVATE_KEY_FILE_HOST` pointing at it. Funding and monitoring: `docs/KEEPER.md`.

Safe v1.4.1 (SafeL2, proxy factory, fallback handler) is deployed at the canonical addresses on both
Robinhood Chain (4663) and Arc (5042). The scripts below use them through `cast`, so they work
whether or not the Safe web app lists these chains.

## 1. Create the Safe (once per chain)

Use three owner addresses on separate devices, ideally hardware wallets, and threshold 2.

```bash
scripts/safe/create-safe.sh --rpc-url https://rpc.mainnet.chain.robinhood.com --threshold 2 \
  --owner 0xOWNER_A --owner 0xOWNER_B --owner 0xOWNER_C -- --ledger
# prints SAFE=0x...
```

Repeat on Arc (`--rpc-url https://rpc.mainnet.arc.io`). Using the same `--salt` and owners gives the
same Safe address on both chains.

## 2. Hand over the live Robinhood contracts

Ownership moves in two steps: the old key proposes, the Safe accepts.

```bash
RPC=https://rpc.mainnet.chain.robinhood.com
FACTORY=0x9f1fAf78adE92C994AB188452338b45c52800748
LOCKER=0x7A1AD6AD30B1c9e276eD80a853E8dA897fE5D63E

# Old owner proposes (last use of the hot key):
cast send $FACTORY "transferOwnership(address)" $SAFE --private-key $PRIVATE_KEY --rpc-url $RPC
cast send $LOCKER  "transferOwnership(address)" $SAFE --private-key $PRIVATE_KEY --rpc-url $RPC

# The Safe accepts, one Safe transaction per contract:
DATA=$(cast calldata "acceptOwnership()")
scripts/safe/safe-tx.sh hash --rpc-url $RPC --safe $SAFE --to $FACTORY --data $DATA
#   each of two owners, on their own device:
scripts/safe/safe-tx.sh sign --hash 0xHASH -- --ledger        # prints OWNER:SIGNATURE
#   anyone (pays gas):
scripts/safe/safe-tx.sh exec --rpc-url $RPC --safe $SAFE --to $FACTORY --data $DATA \
  --sig OWNER_A:0x... --sig OWNER_B:0x... -- --account deployer
# Repeat hash/sign/exec with --to $LOCKER (the Safe nonce has moved on, so hash again).

# Then, from the Safe, send locker fees to the Safe:
DATA=$(cast calldata "setProtocolFeeRecipient(address)" $SAFE)   # hash / sign / exec as above
```

Check: `cast call $FACTORY "owner()(address)" --rpc-url $RPC` returns the Safe, and a call from the
old key, for example `setLaunchFee`, reverts with `Unauthorized`. This flow was rehearsed on a
Robinhood mainnet fork: a single signature is refused, two signatures move ownership, and the old
key is rejected afterwards.

## 3. New deployments

`DeployRobinhoodV2.s.sol` and `DeployArc.s.sol` refuse to deploy to mainnet without `OWNER_SAFE`
(override with `ALLOW_EOA_OWNER=true` only for rehearsals). With it set, the fee recipient defaults
to the Safe and the factory, graduator and buyback ownership is proposed to the Safe. Finish with
one `acceptOwnership()` Safe transaction per contract, as in step 2.

## 4. Retire the hot owner key

1. Sweep the remaining balance of `0x555C…b0c2` to the Safe (keep a little gas until the last
   sweep of live-factory fees).
2. Delete `PRIVATE_KEY` from every `.env`, password manager entry and CI secret that holds it.
3. Use a fresh throwaway deployer key for future deployments.
