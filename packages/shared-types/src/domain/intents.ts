export type IntentActionType =
  'LAUNCH_TOKEN' | 'SWAP_BUY' | 'SWAP_SELL' | 'CLAIM_FEES' | 'EXTERNAL_SWAP';

export interface LaunchTokenIntentPayload {
  name: string;
  symbol: string;
  logo: string;
  description: string;
  twitter?: string;
  telegram?: string;
  discord?: string;
  website?: string;
  farcaster?: string;
  initialBuyAmountWei?: string;
  buyTaxPercent?: number;
  sellTaxPercent?: number;
  creatorTaxWallet?: `0x${string}`;
}

export interface SwapIntentPayload {
  tokenAddress: `0x${string}`;
  isBuy: boolean;
  amountInWei: string;
  minAmountOutWei: string;
  slippageTolerancePercent: number;
}

/** A swap routed by the Uniswap Trading API through the chain's Universal Router. */
export interface ExternalSwapIntentPayload {
  /** NATIVE_CURRENCY (address(0)) for the gas token. */
  tokenIn: `0x${string}`;
  tokenOut: `0x${string}`;
  /** Exact input, in tokenIn base units. */
  amountIn: string;
  slippageTolerancePercent: number;
  /** Contract the swap transaction is sent to. */
  router: `0x${string}`;
}

export interface ClaimFeesIntentPayload {
  tokenAddress: `0x${string}`;
}

export interface TransactionIntent<T = unknown> {
  id: string;
  sender: `0x${string}`;
  action: IntentActionType;
  chainId: number;
  payload: T;
  timestamp: number;
  estimatedGas?: bigint;
}

export interface SecurityPolicyCheck {
  code: string;
  description: string;
  passed: boolean;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'INFO';
  message?: string;
}

export interface SecurityEvaluationResult {
  intentId: string;
  allowed: boolean;
  reason?: string;
  checks: SecurityPolicyCheck[];
  evaluatedAt: number;
  suggestedAction?: 'APPROVE' | 'REJECT' | 'WARN';
}
