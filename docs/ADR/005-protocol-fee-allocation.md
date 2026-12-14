# Architecture Decision Record: Protocol Fee Allocation and Solvency Rules

## Status

Proposed. Drafted 2026-12-15 ET. Builds on ADR 004 (referral rewards).

## Context

goton earns protocol fees from two sources:

| Source                                                                     | Protocol fee                                    |
| -------------------------------------------------------------------------- | ----------------------------------------------- |
| Bonding curve trades (Robinhood Chain)                                     | 1% of the quote amount                          |
| goton Uniswap v4 pools (all chains, after any graduation or direct launch) | 30% of the 1% LP fee, plus 30% of creator taxes |

ADR 004 promises referrers a share of these fees. The team also asked whether part of the fees
should buy back and burn $GOTON, as some launchpads do (for example 65% builder, 10% airdrops,
10% token buyback and burn, 15% treasury).

The overriding constraint is that the company must stay solvent: no program may promise or pay out
more than goton has actually received.

## Decision

### 1. Solvency rules (apply to every program that pays from protocol fees)

1. **Pay only from fees already received.** Payouts for a period are computed after the period
   ends and are capped by the protocol fees that actually reached the protocol fee recipient on that
   chain in that period. Nothing is paid from future fees, loans or the team's own funds.
2. **Hard cap per period.** All fee-funded programs together take at most **40%** of a period's
   protocol fees. If the computed total is higher, every payout in that period is scaled down pro
   rata, and the UI says so.
3. **Operating reserve first.** Before any payout, the treasury keeps a reserve for at least
   **3 months** of fixed costs (servers, RPC, domains, audits). If the reserve is short, payouts for
   the period are deferred, not cancelled, until it is refilled.
4. **No fixed-amount promises.** Programs are stated as percentages of fees, never as fixed USD or
   token amounts per user, so a slow month can never create a debt.
5. **Same asset, same chain.** Rewards are paid in the asset the fees were earned in (ETH on
   Robinhood Chain, USDC on Arc, HYPE on Elysium), on that chain. No conversion risk, no bridging.
6. **Public accounting.** Each period's fees received, payouts and reserve are published (docs page
   or Telegram), with transaction hashes.

### 2. Allocation of protocol fees

| Share of protocol fees | Use                                                                           | Status                      |
| ---------------------- | ----------------------------------------------------------------------------- | --------------------------- |
| up to 20%              | Referral rewards (ADR 004)                                                    | Phase 1 live, claims next   |
| up to 20%              | Growth budget: seasonal campaigns such as the Referral Race, creator bounties | Discretionary, per campaign |
| at least 60%           | Treasury: operations, reserve, audits                                         | Always                      |

The 40% cap in rule 2 covers the first two rows together.

### 3. $GOTON buyback and burn: not adopted for now

A protocol-run buyback and burn of $GOTON funded by protocol fees is **not** part of this
allocation. Reasons:

- `docs/audit/REGULATORY-COMPLIANCE-AUDIT.md` (finding GRC-01, still open) rates protocol-run
  buyback and burn as a critical securities risk under the Howey test: buyers would reasonably
  expect profit from the team's efforts.
- The main $GOTON is still on its bonding curve. A team buyback there would buy from the curve the
  team launched, which reads as the team supporting its own price.
- At current volumes the amounts would be negligible, while the legal risk is not.

Revisit only after (a) GRC-01 has a legal opinion, (b) $GOTON has graduated into its Uniswap v4
pool, and (c) protocol fees cover the operating reserve. Any future version must be described as a
supply mechanism, never with price targets, and must follow the solvency rules above.

Creators can still choose burn or buyback splits for their own tokens through the existing creator
split; that is the creator's decision about their token, not a goton program.

### 4. Worked example (2026-12-15)

Assumptions: fixed costs about $200 a month (VPS, RPC, domains); half of the volume on bonding
curves (1% protocol fee) and half in v4 pools (0.3%), so 0.65% of volume on average; half of the
users referred, a fifth of those by partners; a 10% growth budget.

| Active users | Monthly volume | Protocol fees | Referral | Growth | Treasury | Treasury minus costs |
| ------------ | -------------- | ------------- | -------- | ------ | -------- | -------------------- |
| 5 (today)    | $100           | $0.65         | $0.04    | $0.07  | $0.55    | -$199                |
| 100          | $10,000        | $65           | $3.90    | $6.50  | $55      | -$145                |
| 1,000        | $150,000       | $975          | $59      | $98    | $819     | +$619                |
| 10,000       | $1,000,000     | $6,500        | $390     | $650   | $5,460   | +$5,260              |
| 100,000      | $10,000,000    | $65,000       | $3,900   | $6,500 | $54,600  | +$54,400             |

Worst case at 10,000 users (everyone referred by partners, growth at 20%): $1,300 referral, $1,300
growth, $3,900 (60%) treasury. Break-even is about $37,000 of monthly volume. Below it, rule 3
defers referral payouts, so the program costs nothing until goton covers its own costs.

## Consequences

- Referral rewards can never bankrupt goton: they are a share of fees already received, capped per
  period, and deferred when the reserve is short.
- Phase 2 of ADR 004 (claim contract) must read payouts from the period accounting in rule 1 and
  apply the cap in rule 2 before publishing each Merkle root.
- $GOTON keeps no revenue-linked mechanism for now; listings and grant answers continue to state
  that $GOTON has no utility promise.
- The team needs a monthly close: fees received per chain, reserve check, payouts, publication.
