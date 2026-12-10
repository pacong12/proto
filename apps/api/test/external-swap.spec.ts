import { describe, expect, it, vi } from 'vitest';
import { NATIVE_CURRENCY, SUPPORTED_CHAINS, type TransactionIntent } from '@goton/shared-types';
import {
  ExternalSwapError,
  ExternalSwapService,
  UniswapTradingApiClient,
  parseExternalSwapRequest,
  parseIntegratorFee,
  verifyApprovalTransaction,
  verifyQuoteMatchesRequest,
  verifySwapTransaction,
  type TradingApiPort,
} from '../src/modules/swap';
import { SecurityGateService, SecurityPolicy } from '../src/modules/security';
import { AppError, resolveRateLimitTier } from '../src/core';
import { server } from '../src/server';

const RH = 4663;
const ARC = 5042;
const RH_ROUTER = SUPPORTED_CHAINS[RH].contracts.uniswapTradingRouter!;
const PERMIT2 = SUPPORTED_CHAINS[RH].contracts.permit2!;
const SWAPPER = '0xBc42A5c817516FC2721260b1D07212FAc03bf0F4';
const WETH = '0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73';
const USDG = '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168';
const OTHER = '0x1111111111111111111111111111111111111111';
const ARC_USDC = '0x3600000000000000000000000000000000000000';
const WETH_ARC = '0x128cC466B61f542da60c70e3aA11c10e19B84EDB';

const body = (over: Record<string, unknown> = {}) => ({
  chainId: RH,
  swapper: SWAPPER,
  tokenIn: NATIVE_CURRENCY,
  tokenOut: USDG,
  amountIn: '1000000000000000',
  slippagePercent: 1,
  ...over,
});

const approveData = (spender: string) =>
  `0x095ea7b3${spender.slice(2).toLowerCase().padStart(64, '0')}${'f'.repeat(64)}`;

const quoteFor = (req: Record<string, unknown>) => ({
  chainId: req.chainId,
  swapper: req.swapper,
  input: { token: req.tokenIn, amount: req.amountIn },
  output: { token: req.tokenOut, amount: '2500000', recipient: req.swapper },
});

function code(run: () => unknown): string | undefined {
  try {
    run();
  } catch (e) {
    return (e as ExternalSwapError).code;
  }
  return undefined;
}

describe('external swap requests', () => {
  it('accepts a valid request and resolves the chain router', () => {
    const req = parseExternalSwapRequest(body());
    expect(req.router).toBe(RH_ROUTER);
    expect(req.amountIn).toBe('1000000000000000');
  });

  it('rejects unsupported chains, bad addresses, equal tokens and bad amounts', () => {
    expect(code(() => parseExternalSwapRequest(body({ chainId: 1 })))).toBe('INVALID_CHAIN');
    expect(code(() => parseExternalSwapRequest(body({ swapper: 'nope' })))).toBe('INVALID_ADDRESS');
    expect(code(() => parseExternalSwapRequest(body({ swapper: NATIVE_CURRENCY })))).toBe(
      'INVALID_ADDRESS',
    );
    expect(code(() => parseExternalSwapRequest(body({ tokenOut: NATIVE_CURRENCY })))).toBe(
      'SAME_TOKEN',
    );
    expect(code(() => parseExternalSwapRequest(body({ amountIn: '0' })))).toBe('INVALID_AMOUNT');
    expect(code(() => parseExternalSwapRequest(body({ amountIn: '1.5' })))).toBe('INVALID_AMOUNT');
    expect(code(() => parseExternalSwapRequest(body({ amountIn: 5 })))).toBe('INVALID_AMOUNT');
    expect(code(() => parseExternalSwapRequest(body({ slippagePercent: 0 })))).toBe(
      'INVALID_SLIPPAGE',
    );
    expect(code(() => parseExternalSwapRequest(body({ slippagePercent: 51 })))).toBe(
      'INVALID_SLIPPAGE',
    );
  });

  it('refuses the native token on Arc, where only the USDC ERC-20 is listed', () => {
    const arc = body({
      chainId: ARC,
      tokenIn: NATIVE_CURRENCY,
      tokenOut: '0x3600000000000000000000000000000000000000',
    });
    expect(code(() => parseExternalSwapRequest(arc))).toBe('NATIVE_UNSUPPORTED');
  });
});

describe('external swap transaction checks', () => {
  const native = parseExternalSwapRequest(body());
  const erc20 = parseExternalSwapRequest(body({ tokenIn: WETH }));

  it('accepts a swap to the router with value up to the native input', () => {
    const tx = verifySwapTransaction(
      {
        to: RH_ROUTER.toLowerCase(),
        from: SWAPPER,
        data: '0x3593564c00',
        value: '0x38d7ea4c68000',
        chainId: RH,
      },
      native,
    );
    expect(tx).toMatchObject({ to: RH_ROUTER, value: '1000000000000000' });
  });

  it('rejects another router, chain, sender, missing calldata or extra value', () => {
    const ok = { to: RH_ROUTER, from: SWAPPER, data: '0x3593564c00', value: '0', chainId: RH };
    expect(code(() => verifySwapTransaction({ ...ok, to: OTHER }, native))).toBe(
      'UNTRUSTED_ROUTER',
    );
    expect(code(() => verifySwapTransaction({ ...ok, chainId: 1 }, native))).toBe(
      'BAD_TRANSACTION',
    );
    expect(code(() => verifySwapTransaction({ ...ok, from: OTHER }, native))).toBe(
      'BAD_TRANSACTION',
    );
    expect(code(() => verifySwapTransaction({ ...ok, data: '0x' }, native))).toBe(
      'BAD_TRANSACTION',
    );
    expect(code(() => verifySwapTransaction({ ...ok, value: '1000000000000001' }, native))).toBe(
      'BAD_TRANSACTION',
    );
    expect(code(() => verifySwapTransaction({ ...ok, value: '1' }, erc20))).toBe('BAD_TRANSACTION');
    expect(code(() => verifySwapTransaction(undefined, native))).toBe('BAD_TRANSACTION');
  });

  it('lets Arc USDC (the gas token as an ERC-20) pay native value scaled to 18 decimals', () => {
    const arcRouter = SUPPORTED_CHAINS[ARC].contracts.uniswapTradingRouter!;
    const arc = parseExternalSwapRequest(
      body({
        chainId: ARC,
        tokenIn: ARC_USDC,
        tokenOut: '0x128cC466B61f542da60c70e3aA11c10e19B84EDB',
        amountIn: '5000000',
      }),
    );
    const tx = { to: arcRouter, data: '0x3593564c00', value: '0x4563918244f40000', chainId: ARC };
    expect(verifySwapTransaction(tx, arc).value).toBe('5000000000000000000');
    expect(code(() => verifySwapTransaction({ ...tx, value: '0x4563918244f40001' }, arc))).toBe(
      'BAD_TRANSACTION',
    );
  });

  it('accepts only an approve of the input token to Permit2', () => {
    expect(verifyApprovalTransaction(null, erc20)).toBeNull();
    const ok = { to: WETH, from: SWAPPER, data: approveData(PERMIT2), value: '0' };
    expect(verifyApprovalTransaction(ok, erc20)).toMatchObject({ to: WETH, value: '0' });
    expect(code(() => verifyApprovalTransaction({ ...ok, data: approveData(OTHER) }, erc20))).toBe(
      'BAD_TRANSACTION',
    );
    expect(code(() => verifyApprovalTransaction({ ...ok, to: USDG }, erc20))).toBe(
      'BAD_TRANSACTION',
    );
    expect(code(() => verifyApprovalTransaction({ ...ok, value: '1' }, erc20))).toBe(
      'BAD_TRANSACTION',
    );
  });

  it('matches a quote against the request', () => {
    expect(() => verifyQuoteMatchesRequest(quoteFor(body()), native)).not.toThrow();
    const wrong = { ...quoteFor(body()), output: { token: USDG, recipient: OTHER } };
    expect(code(() => verifyQuoteMatchesRequest(wrong, native))).toBe('QUOTE_MISMATCH');
    expect(code(() => verifyQuoteMatchesRequest(quoteFor(body({ amountIn: '9' })), native))).toBe(
      'QUOTE_MISMATCH',
    );
  });

  it('reads the integrator fee from the environment, capped at 1%', () => {
    expect(parseIntegratorFee('25', SWAPPER)).toEqual({ recipient: SWAPPER, bips: 25 });
    expect(parseIntegratorFee(undefined, SWAPPER)).toBeNull();
    expect(parseIntegratorFee('0', SWAPPER)).toBeNull();
    expect(parseIntegratorFee('101', SWAPPER)).toBeNull();
    expect(parseIntegratorFee('25', 'nope')).toBeNull();
  });
});

describe('EXTERNAL_SWAP security policy', () => {
  const intent = (payload: Record<string, unknown>, chainId = RH): TransactionIntent => ({
    id: 'x',
    sender: SWAPPER,
    action: 'EXTERNAL_SWAP',
    chainId,
    timestamp: 0,
    payload: {
      tokenIn: NATIVE_CURRENCY,
      tokenOut: USDG,
      amountIn: '1000',
      slippageTolerancePercent: 1,
      router: RH_ROUTER,
      ...payload,
    },
  });

  it('allows a swap through the chain router', () => {
    expect(SecurityPolicy.evaluate(intent({})).allowed).toBe(true);
  });

  it('rejects another router, equal tokens, a bad amount and excessive slippage', () => {
    const failed = (p: Record<string, unknown>) =>
      SecurityPolicy.evaluate(intent(p))
        .checks.filter((c) => !c.passed)
        .map((c) => c.code);
    expect(failed({ router: OTHER })).toContain('UNTRUSTED_ROUTER');
    expect(failed({ tokenOut: NATIVE_CURRENCY })).toContain('SAME_SWAP_TOKEN');
    expect(failed({ amountIn: '0' })).toContain('INVALID_SWAP_AMOUNT');
    expect(failed({ amountIn: 'abc' })).toContain('INVALID_SWAP_AMOUNT');
    expect(failed({ slippageTolerancePercent: 80 })).toContain('EXCESSIVE_SLIPPAGE');
    expect(SecurityPolicy.evaluate(intent({ router: OTHER })).allowed).toBe(false);
  });
});

describe('ExternalSwapService', () => {
  const fakeApi = (over: Partial<TradingApiPort> = {}): TradingApiPort => ({
    checkApproval: vi.fn(async () => ({
      approval: { to: WETH, from: SWAPPER, data: approveData(PERMIT2), value: '0' },
    })),
    quote: vi.fn(async (b: Record<string, unknown>) => ({
      routing: 'CLASSIC',
      quote: quoteFor({ ...b, chainId: b.tokenInChainId, amountIn: b.amount }),
      permitData: null,
    })),
    swap: vi.fn(async () => ({
      swap: {
        to: RH_ROUTER,
        from: SWAPPER,
        data: '0x3593564c00',
        value: '1000000000000000',
        chainId: RH,
      },
    })),
    ...over,
  });
  const gate = new SecurityGateService();

  it('is disabled without an API key', async () => {
    const service = new ExternalSwapService(null, gate);
    expect(service.enabled).toBe(false);
    await expect(service.quote(body())).rejects.toMatchObject({ code: 'SWAP_DISABLED' });
  });

  it('quotes Uniswap pools only, with the integrator fee when set', async () => {
    const api = fakeApi();
    const service = new ExternalSwapService(api, gate, { recipient: SWAPPER, bips: 25 });
    const res = await service.quote(body());
    expect(res).toMatchObject({ routing: 'CLASSIC', amountOut: '2500000', permitData: null });
    expect(api.quote).toHaveBeenCalledWith(
      expect.objectContaining({
        protocols: ['V2', 'V3', 'V4'],
        integratorFees: [{ recipient: SWAPPER, bips: 25 }],
      }),
    );
  });

  it('refuses UniswapX routings and quotes for something else', async () => {
    const dutch = fakeApi({ quote: vi.fn(async () => ({ routing: 'DUTCH_V2', quote: {} })) });
    await expect(new ExternalSwapService(dutch, gate).quote(body())).rejects.toMatchObject({
      code: 'NO_ROUTE',
    });
    const swapped = fakeApi({
      quote: vi.fn(async () => ({ routing: 'CLASSIC', quote: quoteFor(body({ tokenOut: WETH })) })),
    });
    await expect(new ExternalSwapService(swapped, gate).quote(body())).rejects.toMatchObject({
      code: 'QUOTE_MISMATCH',
      statusCode: 502,
    });
  });

  it('fails closed when the security gate rejects the intent', async () => {
    const api = fakeApi();
    const denyAll = {
      evaluate: () => ({ intentId: 'x', allowed: false, reason: 'no', checks: [], evaluatedAt: 0 }),
    };
    await expect(new ExternalSwapService(api, denyAll).quote(body())).rejects.toMatchObject({
      code: 'SWAP_REJECTED',
      statusCode: 422,
    });
    expect(api.quote).not.toHaveBeenCalled();
  });

  it('skips the approval for a native input and checks it for an ERC-20', async () => {
    const api = fakeApi();
    const service = new ExternalSwapService(api, gate);
    expect(await service.approval(body())).toEqual({ approval: null });
    expect(api.checkApproval).not.toHaveBeenCalled();
    const res = await service.approval(body({ tokenIn: WETH }));
    expect(res.approval).toMatchObject({ to: WETH });
  });

  it('skips the approval for Arc USDC, which the router takes as native value', async () => {
    const api = fakeApi();
    const res = await new ExternalSwapService(api, gate).approval(
      body({ chainId: ARC, tokenIn: ARC_USDC, tokenOut: WETH_ARC, amountIn: '5000000' }),
    );
    expect(res).toEqual({ approval: null });
    expect(api.checkApproval).not.toHaveBeenCalled();
  });

  it('builds a checked swap transaction and rejects one for another router', async () => {
    const service = new ExternalSwapService(fakeApi(), gate);
    const res = await service.build({ ...body(), quote: quoteFor(body()) });
    expect(res.transaction).toMatchObject({ to: RH_ROUTER, value: '1000000000000000' });

    const evil = fakeApi({
      swap: vi.fn(async () => ({ swap: { to: OTHER, data: '0x3593564c00', value: '0' } })),
    });
    await expect(
      new ExternalSwapService(evil, gate).build({ ...body(), quote: quoteFor(body()) }),
    ).rejects.toMatchObject({ code: 'UNTRUSTED_ROUTER', statusCode: 502 });
  });

  it('requires a matching quote, and a signature when permit data is sent', async () => {
    const service = new ExternalSwapService(fakeApi(), gate);
    await expect(service.build(body())).rejects.toMatchObject({ code: 'INVALID_QUOTE' });
    await expect(
      service.build({ ...body(), quote: quoteFor(body({ amountIn: '7' })) }),
    ).rejects.toMatchObject({ code: 'QUOTE_MISMATCH', statusCode: 400 });
    await expect(
      service.build({
        ...body(),
        quote: quoteFor(body()),
        permitData: { domain: {}, types: {}, values: {} },
      }),
    ).rejects.toMatchObject({ code: 'INVALID_SIGNATURE' });
  });
});

describe('UniswapTradingApiClient', () => {
  const reply = (status: number, json: unknown) =>
    vi.fn(async () => new Response(JSON.stringify(json), { status }));

  it('sends the key and router version, and returns the JSON', async () => {
    const fetchImpl = reply(200, { routing: 'CLASSIC' });
    const client = new UniswapTradingApiClient('k', 'https://api.test', fetchImpl as never);
    expect(await client.quote({ a: 1 })).toEqual({ routing: 'CLASSIC' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.test/quote');
    expect(init.headers).toMatchObject({ 'x-api-key': 'k', 'x-universal-router-version': '2.1.2' });
  });

  it('maps upstream errors to app errors', async () => {
    const run = (status: number, json: unknown) =>
      new UniswapTradingApiClient('k', 'https://api.test', reply(status, json) as never).quote({});
    await expect(run(404, { errorCode: 'ResourceNotFound' })).rejects.toMatchObject({
      code: 'NO_ROUTE',
    });
    await expect(run(429, {})).rejects.toMatchObject({ code: 'SWAP_BUSY', statusCode: 429 });
    await expect(run(400, { detail: 'bad amount' })).rejects.toMatchObject({
      code: 'SWAP_REJECTED',
      message: 'bad amount',
    });
    await expect(run(500, {})).rejects.toBeInstanceOf(AppError);
  });

  it('reports an unreachable API as a 502', async () => {
    const failing = vi.fn(async () => {
      throw new Error('down');
    });
    const client = new UniswapTradingApiClient('k', 'https://api.test', failing as never);
    await expect(client.swap({ quote: {} })).rejects.toMatchObject({
      code: 'SWAP_UPSTREAM_UNAVAILABLE',
      statusCode: 502,
    });
  });
});

describe('swap routes', () => {
  it('puts swap posts on their own rate limit tier', () => {
    expect(resolveRateLimitTier('/api/swap/quote', 'POST')).toEqual({
      tier: 'swap',
      maxRequests: 60,
    });
  });

  it('reports the status and refuses swaps while disabled', async () => {
    const call = (path: string, init?: RequestInit) =>
      server.fetch(
        new Request(`http://localhost:3001${path}`, {
          headers: { 'Content-Type': 'application/json' },
          ...init,
        }),
      );
    const status = await (await call('/api/swap/status')).json();
    expect(status.data).toEqual({ enabled: false });
    expect(
      (await call('/api/swap/quote', { method: 'POST', body: JSON.stringify(body()) })).status,
    ).toBe(503);
    expect((await call('/api/swap/quote', { method: 'POST', body: '{' })).status).toBe(400);
  });
});
