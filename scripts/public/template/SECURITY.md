# Security Policy

## Reporting a vulnerability

Please report vulnerabilities privately through
[GitHub Private Vulnerability Reporting](https://github.com/Goton-Labs/launchpad/security/advisories/new),
or by email to team@goton.fun. Do not open a public issue. The same contact is published at
`https://goton.fun/.well-known/security.txt` (RFC 9116).

Include:

- the affected contract or package and the network,
- step-by-step reproduction, ideally a Foundry test,
- the impact you expect and, if you have one, a proposed fix.

## Response times

- Acknowledgement within 24 hours.
- Triage and severity within 72 hours.
- Fixes are prioritised by severity.

## Scope

In scope:

- `contracts/src/core`, `contracts/src/chains` and `contracts/src/libraries`, as deployed at the
  addresses listed on https://docs.goton.fun/integration/contracts.
- `contracts/src/legacy`, only where a contract is still deployed and holds value.
- `packages/math-sdk` and `packages/contracts-abi`, where a mismatch with the contracts could
  mislead an integrator.

Out of scope:

- Third-party RPC endpoints, wallets and block explorers.
- Attacks that need a compromised device or leaked private keys.
- Known issues in third-party libraries that already have a published advisory.

## Rewards

We pay rewards for valid, previously unknown findings. There is no fixed table yet: each award is
set case by case, according to severity and the value at risk, and paid in USDC. To be eligible:

- you are the first to report the issue, privately, through the channel above;
- you did not drain or move live user funds, degrade the service, or touch other users' accounts.
  Prove impact on a fork or a local deployment;
- you keep the details confidential until the fix is deployed and we agree on disclosure;
- the issue is not already known. This includes the known issues in
  the published audit reports and their known-issues sections;
- you are not a goton team member or contractor, and paying you is not barred by sanctions law.

Findings that need a leaked private key, or a Safe signer acting against the protocol, are
admin-trust issues. They are welcome, but they are rated lower than permissionless attacks.

## Safe harbor

We will not pursue legal action against researchers who act in good faith, test without
degrading service or draining user funds, and keep findings confidential until a fix is deployed.
