# Security Policy

## Overview

Goton is a decentralized launchpad and liquidity bonding protocol operating across EVM-compatible networks, primarily Robinhood Chain (Chain ID: 4663) and Arc Network (Chain ID: 5042). We take the security of our smart contracts, backend indexer services, and client interfaces seriously.

## Supported Versions

Only the latest active release branch is eligible for active security patches and vulnerability triage.

| Version | Supported |
| ------- | --------- |
| 0.24.x  | Yes       |
| < 0.24  | No        |

## In-Scope Components

1. **Smart Contracts (`contracts/src/`)**:
   - `core/BondingCurve.sol`, `core/LaunchpadToken.sol`: constant-product curve math, reserve
     invariants, anti-snipe and creator tax logic.
   - `chains/robinhood/LaunchpadV2Factory.sol`, `chains/arc/LaunchpadV2FactoryArc.sol`: token
     launches, graduation and the emergency circuit breaker.
   - `core/GotonV4Hook.sol`, `core/GotonV4Graduator.sol`, `core/GotonV4Router.sol`,
     `core/GotonV4Buyback.sol`: Uniswap v4 hook (TWAP oracle, taxes), graduation, swaps and
     TWAP-guarded buyback-and-burn.
   - `core/GotonFeeSplitter.sol`, `core/VestingVault.sol`: fee splits, holder dividends and
     vesting.
   - Contracts under `contracts/src/legacy/` are superseded and out of scope unless still deployed.

2. **Backend API & Indexer (`apps/api/`)**:
   - Security Gate & `SecurityPolicy` transaction intent evaluation.
   - Real-time onchain event indexing and trade ingestion.
   - DevOps observability, authentication, and rate-limiting infrastructure.

3. **Frontend Web Client (`apps/frontoffice/`)**:
   - Non-custodial wallet transaction submission workflows.
   - Slippage protection and input validation.

## Out of Scope

- Vulnerabilities in third-party RPC endpoints or public node providers.
- Attacks requiring physical device access or compromised client operating systems.
- Loss of private keys, seed phrases, or user credentials.
- Known third-party library issues with upstream vendor advisories already published.

## Reporting a Vulnerability

If you discover a security vulnerability in the Goton protocol, please report it privately:

1. **GitHub Advisory**: Open a confidential report via [GitHub Private Vulnerability Reporting](https://github.com/Goton-Labs/launchpad/security/advisories/new)
   on the public repository, or by email to team@goton.fun.
   The same contact is published at `https://goton.fun/.well-known/security.txt` (RFC 9116).
2. **Details Required**:
   - Descriptive title and affected component.
   - Detailed step-by-step reproduction steps or executable proof-of-concept (Foundry test preferred for contracts).
   - Assessment of potential impact and proposed remediation.

### Response Timeframes

- **Initial Acknowledgement**: Within 24 hours of receipt.
- **Triage & Severity Assessment**: Within 72 hours.
- **Patch Development & Deployment**: Prioritized based on CVSS severity rating.

## Rewards

We pay rewards for valid, previously unknown findings. There is no fixed table yet: each award is
set case by case, according to severity and the value at risk, and paid in USDC. To be eligible:

- you are the first to report the issue, privately, through the channel above;
- you did not drain or move live user funds, degrade the service, or touch other users' accounts.
  Prove impact on a fork or a local deployment;
- you keep the details confidential until the fix is deployed and we agree on disclosure;
- the issue is not already known. This includes the known issues in
  `docs/audit/EXTERNAL-AUDIT-SCOPE.md` and the findings in the published audit reports;
- you are not a goton team member or contractor, and paying you is not barred by sanctions law.

Findings that need a leaked private key, or a Safe signer acting against the protocol, are
admin-trust issues. They are welcome, but they are rated lower than permissionless attacks.

## Responsible Disclosure & Safe Harbor

We commit to not pursuing legal action against security researchers who:

- Test systems within the scope defined above without degrading service performance or draining live user funds.
- Maintain confidentiality until a patch has been deployed and verified.
- Act in good faith to protect user assets and privacy.
