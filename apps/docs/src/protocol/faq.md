# Frequently Asked Questions (FAQ)

Find answers to common questions about trading, launching, and managing tokens on Goton.

---

## General Questions

### What is Goton?

Goton is a decentralized, non-custodial crypto launchpad supporting **Robinhood Chain** (L2), **Arc Network** (Circle Stablecoin L1), **Elysium** (Kinetiq, native HYPE) and **Ink** (Kraken L2, native ETH). It allows anyone to launch fixed-supply tokens, trade with live charts, and participate in fair launches with permanently locked liquidity.

### Can a developer rug pull or drain liquidity?

**No.** Liquidity is minted into Uniswap v4 positions held by Goton's open-source contracts (`GotonV4Graduator` on Robinhood Chain, the launch factory on Arc, Elysium and Ink), and none of them can withdraw it. One narrow exception exists on Robinhood Chain: if a bonding curve reaches its graduation target but its move into Uniswap keeps failing for 180 days, the protocol's 2-of-3 multisig can withdraw that curve's ETH and tokens so they are not stuck forever.

### What wallets are supported?

Goton supports all standard Ethereum-compatible Web3 wallets, including:

- MetaMask
- Coinbase Wallet
- Rabby Wallet
- Rainbow Wallet
- WalletConnect / Reown compatible mobile wallets

Goton connects wallets only. There is no email or social login, so the app never holds a key for you.

---

## Trading & Swaps

### Why did my trade fail?

Trades usually fail for two reasons:

1. **Slippage Exceeded**: During high volatility, the price changed more than your configured slippage percentage between the time you clicked and block confirmation. Increase slippage in trade settings (e.g. from 1% to 2%).
2. **Insufficient Gas Balance**: Always keep a small balance of native gas token (ETH on Robinhood and Ink, USDC on Arc, HYPE on Elysium) to pay for network execution fees.

### What is the difference between On Curve and Graduated?

- **On Curve (v2)**: The token is currently trading on the mathematical bonding curve. Price increases as tokens are bought.
- **Graduated**: On Robinhood Chain, the curve raised its 4.2 ETH target and the market moved permanently into a locked Uniswap v4 pool. On Arc Network, tokens trade in a Uniswap v4 pool from launch and graduate in-pool once the market cap passes about $45,000. Elysium works the same way, graduating at about 547 HYPE market cap, and so does Ink, at about 30.7 ETH.

### Can I buy or sell at a target price?

Yes. The **Limit** and **TP / SL** tabs place an order that fills automatically when the market cap reaches your target, and you can cancel it at any time. See [Limit, Take-Profit & Stop-Loss Orders](/protocol/advanced-orders).

### What is the difference between Explore and Memestock?

Explore lists every token. Memestock lists only launches with a written thesis whose creator bought and still holds most of their position, ranked by recent trading. See [Feed, Calls, Memestock & Following](/protocol/social).

### Are there any selling restrictions?

**No lockups or cooldowns.** You can sell at any time, with one exception: during an incident the protocol's multisig or its emergency guardian can pause swaps in every Goton pool for at most 3 days, after which trading resumes on its own, and a new pause cannot start until 3 days after the previous one would have ended. Bonding-curve sells on Robinhood Chain are never paused.

---

## Token Creation

### How much does it cost to launch a token?

The protocol deployment fee is **0.0005 ETH** on Robinhood Chain or **Free (0 USDC)** on Arc Network (requires minimum 4.50 USDC initial pre-buy). On Elysium it is free with a minimum 0.05 HYPE initial pre-buy. On Ink it is **0.0005 ETH**, with no initial pre-buy required. This covers smart contract deployment, token minting, and initial liquidity locking.

### Can more tokens be minted later?

**No.** Every token created on Goton has an immutable, fixed supply of exactly **1,000,000,000 tokens** (1 Billion). The contract has no mint function.

### How do creators earn fees?

Each token's fees and tax are split on-chain: **70% to the creator's share on Robinhood Chain, 80% on Arc, Elysium and Ink**, and the rest to the protocol. The creator can divide that share once, before public trading starts, between themselves, holders and buyback-and-burn. See [Creator Fees & Rewards](/protocol/fees-and-burns). Claim accrued fees on your **Profile** page.

---

## Network & Support

### What network does Goton use?

Goton operates as a multi-chain protocol supporting **Robinhood Chain** (Chain ID: `4663`), **Arc Network** (Chain ID: `5042`), **Elysium** (Chain ID: `99901`) and **Ink** (Chain ID: `57073`).

### Where can I get help?

For community assistance, discussions, and updates, join our official community channels or review our [Verified Smart Contracts](/integration/contracts).
