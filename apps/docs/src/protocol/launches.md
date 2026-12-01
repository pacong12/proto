# Launching a Token

Creating your own token on Goton takes less than two minutes and requires zero coding or blockchain development experience.

---

## Step-by-Step Launch Guide

### 1. Connect Your Wallet

Navigate to [%APP_HOST%](%APP_URL%) and click **Connect Wallet** in the top navigation bar. Make sure your wallet is connected to **Robinhood Chain** (Chain ID: 4663).

### 2. Go to the Create Page

Click **Create** or navigate directly to `/launchpad/create`.

### 3. Fill in Token Details

Enter the essential information for your token:

- **Token Name**: The full name (e.g., `Robin Gold`).
- **Ticker Symbol**: 3 to 6 uppercase letters (e.g., `GOLD`).
- **Description**: A short introduction describing your token, purpose, or community vision.
- **Token Logo**: Upload an image file (PNG, JPG, SVG, or WebP). Goton automatically compresses your picture and securely pins it to IPFS.

### 4. Add Community Links (Optional)

You can include official links so traders can verify and join your project:

- Website URL
- Official X (Twitter) handle
- Community Telegram link

### 5. Initial Buy (Optional)

If you wish to purchase an initial allocation as the creator at the launch price, enter the amount (ETH on Robinhood Chain, USDC on Arc). An initial buy is also what lists a launch on [Memestock](/protocol/social#memestock), together with a written description.

### 6. Confirm & Deploy

Click **Launch Token** and confirm the transaction in your wallet:

- **Launch Fee**: Fixed at `0.0005 ETH` on Robinhood Chain, or `0 USDC` on Arc Network (free launch with minimum 4.50 USDC pre-buy).
- Once the transaction confirms, your token is live, verifiable, and tradable immediately!

---

## What Happens to Token Supply?

Every token created on Goton has a strictly fixed supply:

- **Total Supply**: Exactly **1,000,000,000 tokens** (1 Billion).
- **Decimals**: 18.
- **No Minting**: No function exists to mint additional tokens after launch.
- **No Pausing**: The token cannot be frozen or blacklisted.

---

## Graduation

- **Robinhood Chain**: a token trades on its bonding curve until the curve raises **4.2 ETH**. The curve then closes, and its ETH and remaining tokens move into a Uniswap v4 pool whose liquidity is locked for good. Graduation is permissionless: Goton's keeper triggers it within about 30 seconds, and if anyone trades first, their transaction triggers it instead.
- **Arc Network**: there is no curve. A token trades in its locked Uniswap v4 pool from the first block.
- **Elysium** (coming soon): the Arc model priced in native HYPE. A token trades in its locked Uniswap v4 pool from the first block, opening at about 30 HYPE market cap; a launch needs a prebuy of at least 0.05 HYPE.

After graduation the token keeps trading on the same page; the app routes trades to the pool.
