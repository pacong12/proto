import { AppError } from '../../../core/errors';
import { logger } from '../../../core/logging/structured-logger';
import type { TradingApiPort } from '../application/trading-api.port';

type Port = TradingApiPort;

const DEFAULT_BASE_URL = 'https://trade-api.gateway.uniswap.org/v1';
/** The only Universal Router version deployed on Robinhood Chain, Arc and Elysium. */
const UNIVERSAL_ROUTER_VERSION = '2.1.2';
const TIMEOUT_MS = 10_000;

/**
 * Uniswap Trading API client. The API key stays on the server: it is read from the environment
 * and never sent to the browser.
 */
export class UniswapTradingApiClient implements TradingApiPort {
  constructor(
    private readonly apiKey: string,
    private readonly baseUrl = DEFAULT_BASE_URL,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  checkApproval(body: Parameters<Port['checkApproval']>[0]): ReturnType<Port['checkApproval']> {
    return this.post('/check_approval', body);
  }

  quote(body: Parameters<Port['quote']>[0]): ReturnType<Port['quote']> {
    return this.post('/quote', body);
  }

  swap(body: Parameters<Port['swap']>[0]): ReturnType<Port['swap']> {
    return this.post('/swap', body);
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-api-key': this.apiKey,
          'x-universal-router-version': UNIVERSAL_ROUTER_VERSION,
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      logger.warn(`[Swap] Uniswap ${path} unreachable`, {
        error: { name: (err as Error).name, message: (err as Error).message },
      });
      throw new AppError('SWAP_UPSTREAM_UNAVAILABLE', 'Uniswap is not responding, try again', 502);
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    let json: Record<string, unknown>;
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      json = {};
    }
    if (res.ok) return json as T;

    const detail = typeof json.detail === 'string' ? json.detail.slice(0, 200) : res.statusText;
    const errorCode = typeof json.errorCode === 'string' ? json.errorCode : '';
    if (res.status === 404 || errorCode === 'QUOTE_ERROR' || errorCode === 'ResourceNotFound') {
      throw new AppError('NO_ROUTE', 'No route found for this swap', 404);
    }
    if (res.status === 429) {
      throw new AppError('SWAP_BUSY', 'Too many swap requests, try again in a moment', 429);
    }
    logger.warn(`[Swap] Uniswap ${path} failed`, { status: res.status, errorCode, detail });
    if (res.status === 400) throw new AppError('SWAP_REJECTED', detail || 'Swap rejected', 400);
    throw new AppError('SWAP_UPSTREAM_ERROR', 'Uniswap could not handle this swap', 502);
  }
}
