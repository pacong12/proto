import type {
  ExternalSwapIntentPayload,
  SecurityEvaluationResult,
  TransactionIntent,
} from '@goton/shared-types';
import { AppError } from '../../../core/errors';
import { logger } from '../../../core/logging/structured-logger';
import {
  ExternalSwapError,
  needsNoApproval,
  parseExternalSwapRequest,
  verifyApprovalTransaction,
  verifyQuoteMatchesRequest,
  verifySwapTransaction,
  type ExternalSwapRequest,
  type SwapTransaction,
} from '../domain/external-swap';
import type { PermitData, TradingApiPort } from './trading-api.port';

/** Evaluates a transaction intent (the security module's SecurityGateService). */
export interface IntentGate {
  evaluate(intent: TransactionIntent): SecurityEvaluationResult;
}

/** goton's own fee on external swaps, taken from the output by the Universal Router. */
export interface IntegratorFee {
  recipient: `0x${string}`;
  bips: number;
}

export interface ExternalSwapQuote {
  routing: string;
  /** The quote to send back unchanged to build the swap. */
  quote: Record<string, unknown>;
  /** EIP-712 data to sign when the input is an ERC-20, else null. */
  permitData: PermitData | null;
  amountOut: string | null;
}

/** Routings executed with POST /swap. UniswapX orders (DUTCH_*, PRIORITY) are not requested. */
const SWAP_ROUTINGS = new Set(['CLASSIC', 'WRAP', 'UNWRAP']);

/**
 * External swaps through the Uniswap Trading API. Every request is turned into an EXTERNAL_SWAP
 * TransactionIntent and must pass the security gate before Uniswap is called, and every
 * transaction Uniswap returns is checked (router, sender, chain, value) before the browser gets it.
 * Without an API key the service is disabled and every call fails with SWAP_DISABLED.
 */
export class ExternalSwapService {
  constructor(
    private readonly api: TradingApiPort | null,
    private readonly gate: IntentGate,
    private readonly integratorFee: IntegratorFee | null = null,
  ) {}

  get enabled(): boolean {
    return this.api !== null;
  }

  /** The approval transaction the swapper must send first, or null when none is needed. */
  async approval(body: unknown): Promise<{ approval: SwapTransaction | null }> {
    const { api, req } = this.prepare(body);
    // The gas token, and its ERC-20 face on Arc, are paid as native value: no approval.
    if (needsNoApproval(req.network, req.tokenIn)) return { approval: null };
    const res = await api.checkApproval({
      walletAddress: req.swapper,
      token: req.tokenIn,
      amount: req.amountIn,
      chainId: req.network.chainId,
    });
    return { approval: this.guard(() => verifyApprovalTransaction(res.approval, req), true) };
  }

  async quote(body: unknown): Promise<ExternalSwapQuote> {
    const { api, req } = this.prepare(body);
    const res = await api.quote({
      type: 'EXACT_INPUT',
      amount: req.amountIn,
      tokenInChainId: req.network.chainId,
      tokenOutChainId: req.network.chainId,
      tokenIn: req.tokenIn,
      tokenOut: req.tokenOut,
      swapper: req.swapper,
      slippageTolerance: req.slippagePercent,
      routingPreference: 'BEST_PRICE',
      // Uniswap pools only: no UniswapX orders, which need a separate order flow.
      protocols: ['V2', 'V3', 'V4'],
      ...(this.integratorFee ? { integratorFees: [this.integratorFee] } : {}),
    });
    const routing = String(res.routing ?? '');
    if (!SWAP_ROUTINGS.has(routing) || !res.quote || typeof res.quote !== 'object') {
      throw new AppError('NO_ROUTE', 'No route found for this swap', 404);
    }
    this.guard(() => verifyQuoteMatchesRequest(res.quote, req), true);
    const output = (res.quote as { output?: { amount?: unknown } }).output;
    return {
      routing,
      quote: res.quote,
      permitData: res.permitData ?? null,
      amountOut: output?.amount !== undefined ? String(output.amount) : null,
    };
  }

  /** Builds the swap transaction from a quote (and its Permit2 signature for an ERC-20 input). */
  async build(body: unknown): Promise<{ transaction: SwapTransaction }> {
    const { api, req } = this.prepare(body);
    const b = body as { quote?: unknown; signature?: unknown; permitData?: unknown };
    if (!b.quote || typeof b.quote !== 'object') {
      throw new AppError('INVALID_QUOTE', 'quote is required', 400);
    }
    this.guard(() => verifyQuoteMatchesRequest(b.quote, req));
    const signature =
      typeof b.signature === 'string' && /^0x[0-9a-fA-F]{130,}$/.test(b.signature)
        ? b.signature
        : undefined;
    if (b.permitData && !signature) {
      throw new AppError('INVALID_SIGNATURE', 'A Permit2 signature is required', 400);
    }
    const res = await api.swap({
      quote: b.quote as Record<string, unknown>,
      ...(signature && b.permitData ? { signature, permitData: b.permitData as PermitData } : {}),
    });
    const transaction = this.guard(() => verifySwapTransaction(res.swap, req), true);
    logger.info('[Swap] external swap built', {
      chainId: req.network.chainId,
      tokenIn: req.tokenIn,
      tokenOut: req.tokenOut,
    });
    return { transaction };
  }

  /** Validates the request and passes it through the security gate (fail closed). */
  private prepare(body: unknown): { api: TradingApiPort; req: ExternalSwapRequest } {
    if (!this.api) throw new AppError('SWAP_DISABLED', 'Swaps are not enabled', 503);
    const req = this.guard(() => parseExternalSwapRequest(body));
    const intent: TransactionIntent<ExternalSwapIntentPayload> = {
      id: `external-swap-${req.network.chainId}-${req.swapper}-${req.amountIn}`,
      sender: req.swapper,
      action: 'EXTERNAL_SWAP',
      chainId: req.network.chainId,
      payload: {
        tokenIn: req.tokenIn,
        tokenOut: req.tokenOut,
        amountIn: req.amountIn,
        slippageTolerancePercent: req.slippagePercent,
        router: req.router,
      },
      timestamp: Date.now(),
    };
    const verdict = this.gate.evaluate(intent);
    if (!verdict.allowed) {
      logger.warn('[Swap] intent rejected by the security gate', {
        chainId: req.network.chainId,
        reason: verdict.reason,
      });
      throw new AppError('SWAP_REJECTED', verdict.reason ?? 'Swap rejected', 422);
    }
    return { api: this.api, req };
  }

  /**
   * Turns a broken swap rule into a 400, or a 502 when `upstream` (the rule checked a response
   * from Uniswap, not the caller's input).
   */
  private guard<T>(run: () => T, upstream = false): T {
    try {
      return run();
    } catch (err) {
      if (err instanceof ExternalSwapError) {
        if (upstream) logger.warn('[Swap] Uniswap response rejected', { code: err.code });
        throw new AppError(err.code, err.message, upstream ? 502 : 400);
      }
      throw err;
    }
  }
}
