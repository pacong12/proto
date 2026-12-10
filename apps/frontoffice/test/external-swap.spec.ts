import { describe, expect, it } from 'vitest';
import { SUPPORTED_CHAINS } from '@goton/shared-types';
import {
  assertApprovalTx,
  assertRouterTx,
  permitTypedData,
  swapRouterOf,
  type PermitData,
} from '../src/lib/external-swap';

const RH = SUPPORTED_CHAINS[4663];
const ROUTER = RH.contracts.uniswapTradingRouter!;
const PERMIT2 = RH.contracts.permit2!;
const WETH = '0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73';
const OTHER = '0x1111111111111111111111111111111111111111';

const permit = (
  over: { spender?: string; token?: string; verifyingContract?: string; chainId?: number } = {},
): PermitData => ({
  domain: {
    name: 'Permit2',
    chainId: over.chainId ?? 4663,
    verifyingContract: over.verifyingContract ?? PERMIT2,
  },
  types: {
    EIP712Domain: [{ name: 'name', type: 'string' }],
    PermitDetails: [
      { name: 'token', type: 'address' },
      { name: 'amount', type: 'uint160' },
      { name: 'expiration', type: 'uint48' },
      { name: 'nonce', type: 'uint48' },
    ],
    PermitSingle: [
      { name: 'details', type: 'PermitDetails' },
      { name: 'spender', type: 'address' },
      { name: 'sigDeadline', type: 'uint256' },
    ],
  },
  values: {
    details: { token: over.token ?? WETH, amount: '1', expiration: '1', nonce: '0' },
    spender: over.spender ?? ROUTER,
    sigDeadline: '1',
  },
});

describe('external swap browser checks', () => {
  it('knows the router of every chain with a token list', () => {
    expect(swapRouterOf(RH)).toBe(ROUTER);
    expect(swapRouterOf(SUPPORTED_CHAINS[5042])).toBe(
      SUPPORTED_CHAINS[5042].contracts.uniswapTradingRouter,
    );
  });

  it('only lets transactions to the Uniswap router through', () => {
    expect(() => assertRouterTx({ to: ROUTER, data: '0x00', value: '0' }, RH)).not.toThrow();
    expect(() => assertRouterTx({ to: OTHER, data: '0x00', value: '0' }, RH)).toThrow(/blocked/);
  });

  it('only accepts a value-free approval on the input token', () => {
    expect(() => assertApprovalTx({ to: WETH, data: '0x00', value: '0' }, WETH)).not.toThrow();
    expect(() => assertApprovalTx({ to: OTHER, data: '0x00', value: '0' }, WETH)).toThrow();
    expect(() => assertApprovalTx({ to: WETH, data: '0x00', value: '1' }, WETH)).toThrow();
  });

  it('builds Permit2 typed data for the router and drops the domain type', () => {
    const typed = permitTypedData(permit(), RH, WETH);
    expect(typed.primaryType).toBe('PermitSingle');
    expect(Object.keys(typed.types)).not.toContain('EIP712Domain');
    expect(typed.message).toMatchObject({ sigDeadline: 1n, details: { amount: 1n, nonce: 0n } });
  });

  it('refuses a permit for another spender, token, contract or chain', () => {
    expect(() => permitTypedData(permit({ spender: OTHER }), RH, WETH)).toThrow(/blocked/);
    expect(() => permitTypedData(permit({ token: OTHER }), RH, WETH)).toThrow(/blocked/);
    expect(() => permitTypedData(permit({ verifyingContract: OTHER }), RH, WETH)).toThrow(
      /blocked/,
    );
    expect(() => permitTypedData(permit({ chainId: 1 }), RH, WETH)).toThrow(/blocked/);
  });
});
