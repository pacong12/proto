# On-chain Incident Runbook

What to do when a Goton contract is being exploited or behaves unexpectedly on mainnet. Times are
US Eastern (ET). Background on the two pauses and the guardian: [KEY-CUSTODY.md](./KEY-CUSTODY.md).

## Contracts (read on-chain 2026-12-13)

| Chain                  | Factory                                      | Hook                                         | Owner / hook admin                                |
| ---------------------- | -------------------------------------------- | -------------------------------------------- | ------------------------------------------------- |
| Robinhood Chain (4663) | `0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64` | `0x02c618481f48159AA40C7D081B387056D0df20CC` | Safe `0xCdE0e8c83D44ACd96636567027637CaC065A043a` |
| Arc (5042)             | `0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0` | `0x02c618481f48159AA40C7D081B387056D0df20CC` | Safe (same address)                               |
| Elysium (99901)        | `0xf08b4B11568d4ca962e8C71A1B28d6051b405E51` | `0x0bEEbD2FF17C13943cB33a0249F7ae357786e0Cc` | Safe (same address)                               |

Robinhood Chain graduator: `0xA7d15A5Cd49a4a9764Ef23193c54f2e9479eE377`. RPCs:
`https://rpc.mainnet.chain.robinhood.com`, `https://rpc.mainnet.arc.io`,
`https://rpc.elysium.kinetiq.xyz`.

## 1. Confirm (minutes)

- Find the transactions: the explorer, the API logs and the Telegram alerts.
- Decide which path is hit: launches or the bonding curve (factory), or pool swaps and taxes (hook).
- Do not post details of an unfixed bug in public channels.

## 2. Contain

Pause the narrowest thing that stops the loss.

- **Launch or curve path:** pause the factory. Curve sells, pool swaps and claims stay open.
- **Pools being drained:** pause the hook. Every swap in every Goton pool on that chain stops,
  sells included, for at most 3 days, and the next pause can only start 3 days after that.

The guardian is Safe signer A, `0x35cE10cdDD07Cf8f1Bf478a3891186e1380b2C04`, once the GT-04 Safe
transactions are executed. It can pause alone, with no second signature, from its own wallet:

```bash
cast send <factory-or-hook> "pause()" --rpc-url <rpc> --ledger
```

Without a guardian, queue `pause()` on the Safe (app.safe.global) for the same contract and get a
second signer to approve. Check the result:

```bash
cast call <factory> "paused()(bool)" --rpc-url <rpc>
cast call <hook> "pausedUntil()(uint256)" --rpc-url <rpc>
```

## 3. Communicate

- Within 30 minutes of pausing: a short notice on X (@gotonfun) and in the Telegram community:
  what is paused, that funds in pools stay where they are, and when the next update comes.
- Contact for partners and researchers: team@goton.fun.

## 4. Fix and resume

- Contracts are not upgradeable. A fix means a new deployment
  ([CONTRACT-DEPLOY-RUNBOOK.md](./CONTRACT-DEPLOY-RUNBOOK.md)) and pointing the apps at it.
- Only the Safe can unpause: `unpause()` on the factory or the hook. A hook pause also lapses on its
  own after 3 days, so decide before then whether trading may resume.

## 5. Afterwards

Within a week: a post-mortem in `docs/audit/` (timeline in ET, root cause, loss, fix, what to
change), and a public summary once the fix is live.

## Rehearsal

Before relying on this runbook, rehearse a pause and unpause on a testnet deployment with the real
guardian key and two Safe signers, and note how long each step took.
