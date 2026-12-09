import {
  ApiEnvelope,
  TransactionIntent,
  SecurityEvaluationResult,
  ok,
  err,
} from '@goton/shared-types';
import { SecurityGateService } from '../application/security-gate.service';
import { logger, errorContext } from '../../../core/logging/structured-logger';

export class SecurityController {
  constructor(private readonly securityGateService: SecurityGateService) {}

  evaluateIntent(intent: TransactionIntent): ApiEnvelope<SecurityEvaluationResult> {
    if (!intent || !intent.id || !intent.action) {
      return err('INVALID_INTENT', 'Transaction intent payload is malformed');
    }

    try {
      const evaluation = this.securityGateService.evaluate(intent);
      if (!evaluation.allowed) {
        logger.warn('[Security] transaction intent rejected', {
          intentId: intent.id,
          action: intent.action,
          reason: evaluation.reason,
        });
      }
      return ok(evaluation);
    } catch (error) {
      logger.error('[Security] intent evaluation failed', {
        intentId: intent.id,
        ...errorContext(error),
      });
      return err('SECURITY_EVALUATION_FAILED', (error as Error).message);
    }
  }
}
