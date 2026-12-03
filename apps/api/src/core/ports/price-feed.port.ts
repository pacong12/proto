/**
 * Port interface for retrieving live cryptocurrency prices.
 */
export interface PriceFeedPort {
  /**
   * Returns the current price of Ethereum in USD.
   */
  getEthPriceUsd(): Promise<number>;

  /**
   * Returns the current USD price of the quote/gas asset for the given chain: 1.0 for a
   * stablecoin quote (Arc USDC), else the network's `quotePriceFeed` (Robinhood ETH, Elysium HYPE).
   */
  getQuoteAssetPriceUsd(chainId: number): Promise<number>;
}
