import type { TradingApiTransaction } from '../domain/external-swap';

/** EIP-712 data the wallet signs so Permit2 lets the router pull the input token. */
export interface PermitData {
  domain: Record<string, unknown>;
  types: Record<string, unknown>;
  values: Record<string, unknown>;
}

export interface TradingApiQuoteResponse {
  requestId?: string;
  routing?: string;
  quote?: Record<string, unknown>;
  permitData?: PermitData | null;
}

/** The Uniswap Trading API calls the external swap needs. */
export interface TradingApiPort {
  checkApproval(body: {
    walletAddress: string;
    token: string;
    amount: string;
    chainId: number;
  }): Promise<{ approval?: TradingApiTransaction | null }>;
  quote(body: Record<string, unknown>): Promise<TradingApiQuoteResponse>;
  swap(body: {
    quote: Record<string, unknown>;
    signature?: string;
    permitData?: PermitData;
  }): Promise<{ swap?: TradingApiTransaction }>;
}
