# Creator Fees & Rewards

Goton aligns the long-term success of token creators with their communities by offering one of the most creator-friendly fee structures in the entire blockchain ecosystem.

---

## Fee Distribution

Where fees come from depends on the chain:

- **Robinhood Chain**: while a token is on its bonding curve, each curve trade pays a 1% fee to the protocol. After graduation, the locked Uniswap v4 pool charges a 1% LP fee.
- **Arc Network**: the Uniswap v4 pool charges a 1% LP fee from launch, plus an optional buy/sell tax of 0–10% that the creator sets at launch.
- **Elysium**: the same as Arc, with fees and tax paid in HYPE.
- **Ink**: the same as Arc, with fees and tax paid in ETH.

Pool fees and taxes are split by each token's on-chain fee splitter:

- **To the protocol** treasury: 30% on Robinhood Chain, 20% on Arc, Elysium and Ink. The contracts cap the protocol cut at 30% and the launch fee at 10 USDC on Arc, 1 HYPE on Elysium and 0.01 ETH on Robinhood Chain and Ink.
- **The rest (70% or 80%) is the creator's share**, which the creator can divide once, before public trading starts, between:
  - **Creator**: claimable by the creator (or their redirected recipient).
  - **Holders**: streamed to token holders pro-rata over 24 hours.
  - **Buyback & Burn**: bought back in the token's own pool by the `GotonV4Buyback` contract and sent to the dead address. Each buyback is capped at the pool's 30-minute TWAP ± 2%, so a manipulated price only pauses the buyback until it normalises.
  - **Liquidity**: sent to the protocol liquidity vault, which is currently the protocol treasury. The goton.fun app does not offer this option, because it does not add liquidity to the token's own pool.

By default the whole creator share goes to the creator. The protocol share is not used for buybacks.

---

## How Creators Claim Rewards

1. Connect the wallet that originally created the token.
2. Go to your **Profile** page (`/profile`).
3. Under the **My Launches** section, view your accumulated uncollected ETH and token rewards.
4. Click **Claim Fees** to withdraw your rewards directly to your wallet in a single transaction.

---

## Team Payouts

A creator can share their fee share with a team. Under **Advanced → Fee recipients** on the create page, add team wallets with fixed percentages (up to 10 wallets, adding up to 100%). The app then creates a `GotonTeamSplitter` for the team before the launch:

- **Robinhood Chain**: the token tax goes to the team from launch. After graduation, route the pool fees to the same team from your profile (48-hour timelock).
- **Arc and Elysium**: fees and tax reach the team once the payout redirect proposed at launch becomes active, 48 hours later. Until then they go to the creator.

The team contract has no owner and its members and shares can never change. Anyone can release the members' shares from the token page (**About → Team payouts**); each member is always paid directly.

---

## Fee Redirection (Community Takeovers)

If a creator wishes to reward their community or hand over project leadership:

- Only the creator can redirect the creator portion of the fees to a DAO treasury, community multisig, or reward contract. A proposal can be accepted after a 48-hour timelock, and the creator can cancel it until it is accepted.
- The creator can then lock the recipient permanently. The protocol can never move a creator's fees.
- This feature empowers community takeovers (CTO) by turning project revenue into community-owned funding. See [Community Takeovers](./community-takeovers.md).
