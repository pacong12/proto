# Architecture Decision Record: Post-Quantum Second Factor for the Admin Safe

## Status

Proposed (design only; nothing deployed). Drafted 2026-12-12 ET.

## Context

### Threat

A large enough quantum computer breaks ECDSA over secp256k1: given a public key, it recovers the
private key. Every EVM account that has sent a transaction has exposed its public key. Published
estimates put such a machine years away, but signatures made today cannot be upgraded later, and
admin keys tend to live for years.

### What goton exposes to a broken ECDSA key

| Asset                                                                           | Exposure                                                                                                  |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `LaunchpadToken`                                                                | None: no owner, no mint.                                                                                  |
| Locked Uniswap v4 liquidity                                                     | None: no withdraw function.                                                                               |
| Admin Safe `0xCdE0…043a` (2-of-3, L2 v1.4.1, same address on 4663, 5042, 99901) | Owner of the factories, graduator, buyback, vesting vault; immutable hook admin (unpause, `setGuardian`). |
| Emergency guardian (hot key)                                                    | `pause()` only: at most `PAUSE_MAX` (3 days), then `PAUSE_COOLDOWN`. Unpause is Safe-only.                |
| Users' and creators' wallets                                                    | ECDSA EOAs. Outside goton's control.                                                                      |

Admin powers behind the Safe (from the contracts): launch fee (`setLaunchFee`, capped), default
fee split and launcher wiring (`GotonV4Graduator.setDefaultSplit`, `setLauncher`), vesting vault
launcher, `BuybackBurner` settings and `emergencyWithdrawWeth`, ownership transfers, hook
`unpause` and `setGuardian`, and `LaunchpadV2Factory.emergencyWithdrawFromCurve`, which only works
on a curve that graduated, was never migrated and is past its migration deadline.

An attacker who recovers two of the three Safe signer keys can exercise all of these. That is the
gap this ADR closes.

### Available post-quantum tooling (checked 2026-12-12)

- ZKNOX `ETHFALCON` (Ethereum Foundation backed): Solidity Falcon verifiers. EVM-friendly variant
  (Keccak instead of SHAKE) about 1.4 to 1.8M gas; NIST Falcon-512 about 3.8 to 4.8M gas.
  Experimental, not audited.
- EIP-8052 (draft) Falcon precompile, about 3,000 gas. Not live on any goton network.
- No wallet signs Falcon today; signing runs in ZKNOX's offline tooling.

## Decision (proposed)

Add a Safe transaction guard, `PqAdminGuard`, that makes every transaction the admin Safe executes
require a Falcon signature over that transaction, in addition to the existing 2-of-3 ECDSA
multisig.

### Principle: AND, never OR

The Falcon check is added on top of the multisig. A bug in the unaudited verifier can block admin
transactions; it cannot let a transaction through that the multisig did not approve. The security
of the Safe can only go up, never below today's level.

### Flow

1. Owners build and sign a Safe transaction as today, giving `safeTxHash` for nonce `n`.
2. The holder of the Falcon key signs, offline, the digest
   `keccak256(abi.encode("goton.pq-admin.v1", chainId, safe, guard, safeTxHash))`.
3. Anyone calls `PqAdminGuard.approve(safeTxHash, falconSig)`. The guard verifies the signature
   against the stored Falcon public key and sets `approved[safeTxHash] = true`. This is a separate
   transaction because Safe's guard hook receives no extra data; it costs about 1.5M gas, a few
   cents on these L2s.
4. `execTransaction` runs. In `checkTransaction`, the guard recomputes the hash with
   `Safe.getTransactionHash(..., nonce - 1)` (the Safe increments the nonce before calling the
   guard; confirm this against the deployed v1.4.1 code in tests), requires `approved[hash]`, and
   deletes it so the approval cannot be reused.
5. `checkAfterExecution` does nothing.

The digest binds the chain ID, the Safe and the guard, so an approval for one chain cannot be
replayed on another chain or another Safe. The nonce inside `safeTxHash` prevents replay on the
same Safe.

### Escape hatch (loss of the Falcon key or a verifier bug)

Without a way out, a lost Falcon key or a verifier bug would freeze the Safe forever, including
the hook's `unpause`.

- `queueBypass(safeTxHash)`: callable only by the Safe's owners (checked through
  `OwnerManager.isOwner`). Emits `BypassQueued(safeTxHash, executableAt)` with
  `executableAt = now + BYPASS_DELAY` (proposed 14 days).
- After the delay, `checkTransaction` accepts that transaction without a Falcon approval.
- `cancelBypass(safeTxHash, falconSig)`: the Falcon key holder can cancel any queued bypass.

So an attacker who breaks the ECDSA keys must announce the attack 14 days in advance, and the
Falcon key holder can cancel it. If the Falcon key is truly lost, the team waits out the delay.
The delay must be longer than any action that would let an attacker profit faster: pause lasts at
most 3 days and needs the guardian, not the Safe, so 14 days leaves a margin.

### Key management

- One Falcon-512 key (EVM-friendly variant) to start. Several Falcon keys with a threshold would
  multiply the verification gas; revisit when a precompile exists.
- Generated offline on an air-gapped machine with ZKNOX tooling. The private key is stored
  encrypted with two offline backups held by different team members. Never on the Mac that holds
  the deployer keystore, never in the repo or on the VPS.
- `rotatePqKey(newKey)`: callable only by the Safe itself, so it already passes through the guard
  and needs a valid Falcon signature from the current key (or the 14-day bypass).
- The public key (897 bytes for Falcon-512, stored in the verifier's expected format) is written
  with SSTORE2 to keep the guard's storage reads cheap.

### Removing the guard

`Safe.setGuard(address(0))` is itself a Safe transaction, so it needs a Falcon approval or the
14-day bypass. The guard cannot be removed quietly.

### Deployment

- One `PqAdminGuard` and one verifier per chain (4663, 5042, 99901). Robinhood Chain's 96 KB
  contract size limit is not a constraint for the verifier.
- Order: a testnet Safe first (Arc testnet 5042002, Robinhood Chain testnet 46630), then mainnet
  Arc, Elysium, Robinhood Chain. Each step: deploy, verify on Sourcify, then one Safe transaction
  `setGuard(guard)`.
- Before `setGuard` on mainnet: a dry run of approve plus execute for a harmless Safe transaction
  (for example a zero-value call to the Safe itself).

## Out of scope

- The emergency guardian hot key (pause only, bounded and owner-reversible).
- The deployer EOA `0xBc42…F0F4`, which holds no contract role after the Safe handover but holds
  the team's GOTON from the Arc creator prebuy. Moving those funds to the Safe is a separate step.
- Users' and creators' wallets. A post-quantum gate on pools (swaps only from post-quantum
  accounts) is rejected: no wallet supports it and it would block almost every user.

## Testing

Foundry, against the real Safe L2 v1.4.1 bytecode on forks of all three chains:

- valid approval then execution passes; missing approval reverts;
- an approval cannot be reused (same nonce) or replayed on another chain, Safe or guard;
- a wrong or truncated Falcon signature, or a signature by another key, fails;
- `setGuard(address(0))` and `rotatePqKey` need an approval;
- bypass: only owners can queue, execution before the delay reverts, after the delay passes,
  `cancelBypass` with a valid Falcon signature cancels;
- fuzz on transaction fields; gas snapshot for `approve`.

## Audit

The guard is new security-critical code: external audit before mainnet. The ZKNOX verifier stays
unaudited third-party code; the AND principle limits its failure to a blocked admin transaction,
which the bypass covers.

## Consequences

- Positive: two of three Safe keys are no longer enough to control goton; an attacker would also
  need the Falcon key or 14 days of public notice. goton can say, truthfully, that its admin is
  protected by a post-quantum signature and that its tokens and liquidity have no key to steal.
- Negative: every admin action needs an extra offline signing step and an extra transaction; the
  Falcon key becomes a custody duty; a lost key costs 14 days.
- What goton must not claim: that goton or its tokens are "quantum-proof". Users' wallets remain
  ECDSA.

## Open questions

1. Bypass delay: 14 days, or 7?
2. Who holds the Falcon key and the two backups?
3. Audit budget and auditor.
4. Wait for EIP-8052 or an equivalent precompile on Arbitrum Nitro chains before shipping, or ship
   with the Solidity verifier now?
