import {
  TransactionIntent,
  SecurityEvaluationResult,
  SecurityPolicyCheck,
  CHAINS,
  SUPPORTED_CHAINS,
  isAddress,
  LaunchTokenIntentPayload,
  SwapIntentPayload,
  ExternalSwapIntentPayload,
  isDeployed,
} from '@goton/shared-types';

/** A percentage in [0, max]: NaN, strings and missing values fail (NaN < 0 and NaN > max are both false). */
function inPercentRange(v: unknown, max: number): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
}

export class SecurityPolicy {
  static evaluate(intent: TransactionIntent): SecurityEvaluationResult {
    const checks: SecurityPolicyCheck[] = [];

    // Chain ID Verification — accept all chains that this protocol supports.
    if (!SUPPORTED_CHAINS[intent.chainId]) {
      checks.push({
        code: 'INVALID_CHAIN_ID',
        description: `Chain ID ${intent.chainId} is not a supported network (${CHAINS.map((c) => `${c.name} ${c.chainId}`).join(', ')})`,
        passed: false,
        severity: 'CRITICAL',
      });
    } else {
      checks.push({
        code: 'VALID_CHAIN_ID',
        description: 'Chain ID verified',
        passed: true,
        severity: 'INFO',
      });
    }

    // 2. Sender Address Format
    if (!isAddress(intent.sender)) {
      checks.push({
        code: 'INVALID_SENDER',
        description: 'Sender address must be a valid 42-character hex string',
        passed: false,
        severity: 'CRITICAL',
      });
    } else {
      checks.push({
        code: 'VALID_SENDER',
        description: 'Sender address format is valid',
        passed: true,
        severity: 'INFO',
      });
    }

    // 3. Action-Specific Policies
    if (intent.payload && typeof intent.payload === 'object') {
      if (intent.action === 'LAUNCH_TOKEN') {
        const payload = intent.payload as LaunchTokenIntentPayload;
        if (!payload.name || payload.name.trim().length === 0 || payload.name.length > 60) {
          checks.push({
            code: 'INVALID_TOKEN_NAME',
            description: 'Token name must be between 1 and 60 characters',
            passed: false,
            severity: 'HIGH',
          });
        }
        if (!payload.symbol || payload.symbol.trim().length === 0 || payload.symbol.length > 20) {
          checks.push({
            code: 'INVALID_TOKEN_SYMBOL',
            description: 'Token symbol must be between 1 and 20 characters',
            passed: false,
            severity: 'HIGH',
          });
        }
        if (!payload.logo || payload.logo.trim().length === 0) {
          checks.push({
            code: 'MISSING_TOKEN_IMAGE',
            description: 'Token logo image URI or data encoding is required',
            passed: false,
            severity: 'HIGH',
          });
        }
        // Validate custom tax constraints (max 10% each)
        if (payload.buyTaxPercent !== undefined && !inPercentRange(payload.buyTaxPercent, 10)) {
          checks.push({
            code: 'EXCESSIVE_BUY_TAX',
            description: `Buy tax ${payload.buyTaxPercent}% exceeds maximum allowable threshold of 10%`,
            passed: false,
            severity: 'CRITICAL',
          });
        }
        if (payload.sellTaxPercent !== undefined && !inPercentRange(payload.sellTaxPercent, 10)) {
          checks.push({
            code: 'EXCESSIVE_SELL_TAX',
            description: `Sell tax ${payload.sellTaxPercent}% exceeds maximum allowable threshold of 10%`,
            passed: false,
            severity: 'CRITICAL',
          });
        }
        if (payload.creatorTaxWallet && !isAddress(payload.creatorTaxWallet)) {
          checks.push({
            code: 'INVALID_TAX_WALLET',
            description: 'Creator tax recipient wallet must be a valid 42-character hex address',
            passed: false,
            severity: 'HIGH',
          });
        }
      } else if (intent.action === 'SWAP_BUY' || intent.action === 'SWAP_SELL') {
        const payload = intent.payload as SwapIntentPayload;
        if (!inPercentRange(payload.slippageTolerancePercent, 50)) {
          checks.push({
            code: 'EXCESSIVE_SLIPPAGE',
            description: `Slippage tolerance ${payload.slippageTolerancePercent}% is outside safe bounds (0 - 50%)`,
            passed: false,
            severity: 'HIGH',
          });
        }
        if (!isAddress(payload.tokenAddress)) {
          checks.push({
            code: 'INVALID_TARGET_TOKEN',
            description: 'Swap target token address is invalid',
            passed: false,
            severity: 'CRITICAL',
          });
        }
      } else if (intent.action === 'EXTERNAL_SWAP') {
        checks.push(...externalSwapChecks(intent));
      } else {
        checks.push({
          code: 'UNKNOWN_ACTION',
          description: `Unrecognized transaction action: ${intent.action}`,
          passed: false,
          severity: 'CRITICAL',
        });
      }
    } else {
      checks.push({
        code: 'INVALID_PAYLOAD',
        description: 'Transaction payload must be a non-null object',
        passed: false,
        severity: 'CRITICAL',
      });
    }

    const hasCriticalFailure = checks.some((c) => !c.passed && c.severity === 'CRITICAL');
    const hasHighFailure = checks.some((c) => !c.passed && c.severity === 'HIGH');
    const allowed = !hasCriticalFailure && !hasHighFailure;

    return {
      intentId: intent.id,
      allowed,
      reason: allowed
        ? undefined
        : checks
            .filter((c) => !c.passed)
            .map((c) => c.description)
            .join('; '),
      checks,
      evaluatedAt: Date.now(),
      suggestedAction: allowed ? 'APPROVE' : 'REJECT',
    };
  }
}

/** Largest exact-input amount accepted, in base units (far above any real balance). */
const MAX_EXTERNAL_SWAP_AMOUNT = 10n ** 40n;

/**
 * Checks of an external swap (Uniswap Trading API): the transaction must go to the chain's Uniswap
 * Universal Router, swap two different valid tokens, spend a positive amount and keep slippage in
 * bounds. Fails closed: a chain without a configured router rejects every external swap.
 */
function externalSwapChecks(intent: TransactionIntent): SecurityPolicyCheck[] {
  const payload = intent.payload as ExternalSwapIntentPayload;
  const checks: SecurityPolicyCheck[] = [];
  const fail = (code: string, description: string, severity: 'CRITICAL' | 'HIGH') =>
    checks.push({ code, description, passed: false, severity });

  const router = SUPPORTED_CHAINS[intent.chainId]?.contracts.uniswapTradingRouter;
  if (!isDeployed(router)) {
    fail('EXTERNAL_SWAP_UNAVAILABLE', 'External swaps are not available on this chain', 'CRITICAL');
  } else if (
    typeof payload.router !== 'string' ||
    payload.router.toLowerCase() !== router.toLowerCase()
  ) {
    fail('UNTRUSTED_ROUTER', 'Swap must be sent to the Uniswap Universal Router', 'CRITICAL');
  }
  if (!isAddress(payload.tokenIn) || !isAddress(payload.tokenOut)) {
    fail('INVALID_SWAP_TOKEN', 'Swap tokens must be valid addresses', 'CRITICAL');
  } else if (payload.tokenIn.toLowerCase() === payload.tokenOut.toLowerCase()) {
    fail('SAME_SWAP_TOKEN', 'Swap tokens must differ', 'HIGH');
  }
  let amount = -1n;
  try {
    if (typeof payload.amountIn === 'string' && /^\d{1,41}$/.test(payload.amountIn)) {
      amount = BigInt(payload.amountIn);
    }
  } catch {
    amount = -1n;
  }
  if (amount <= 0n || amount > MAX_EXTERNAL_SWAP_AMOUNT) {
    fail('INVALID_SWAP_AMOUNT', 'Swap amount must be a positive integer in base units', 'HIGH');
  }
  if (!inPercentRange(payload.slippageTolerancePercent, 50)) {
    fail(
      'EXCESSIVE_SLIPPAGE',
      `Slippage tolerance ${payload.slippageTolerancePercent}% is outside safe bounds (0 - 50%)`,
      'HIGH',
    );
  }
  if (checks.length === 0) {
    checks.push({
      code: 'VALID_EXTERNAL_SWAP',
      description: 'External swap verified',
      passed: true,
      severity: 'INFO',
    });
  }
  return checks;
}
