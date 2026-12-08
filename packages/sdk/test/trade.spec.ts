import { describe, expect, it, vi } from 'vitest';
import type { PublicClient, WalletClient } from 'viem';
import { arc, robinhood } from '../src/chains';
import { applySlippage, buy, getTokenState, poolKeyOf, quoteBuy, sell } from '../src/trade';

const TOKEN = '0x9999999999999999999999999999999999999999' as const;
const LOW_TOKEN = '0x0000000000000000000000000000000000000001' as const;
const CURVE = '0x2222222222222222222222222222222222222222' as const;
const CREATOR = '0x3333333333333333333333333333333333333333' as const;
const USER = '0x4444444444444444444444444444444444444444' as const;
const ZERO = '0x0000000000000000000000000000000000000000' as const;

/** A PublicClient whose reads answer by function name. */
function publicClient(reads: Record<string, unknown>, simulated = 0n) {
  return {
    readContract: vi.fn(async ({ functionName }: { functionName: string }) => {
      if (!(functionName in reads)) throw new Error(`unexpected read ${functionName}`);
      return reads[functionName];
    }),
    simulateContract: vi.fn(async () => ({ result: simulated })),
    waitForTransactionReceipt: vi.fn(async () => ({ status: 'success', logs: [] })),
  } as unknown as PublicClient & {
    readContract: ReturnType<typeof vi.fn>;
    simulateContract: ReturnType<typeof vi.fn>;
  };
}

function walletClient(chainId: number) {
  return {
    account: { address: USER, type: 'json-rpc' },
    chain: { id: chainId },
    writeContract: vi.fn(async () => '0xabc'),
  } as unknown as WalletClient & { writeContract: ReturnType<typeof vi.fn> };
}

describe('poolKeyOf', () => {
  it('puts the native quote first on Robinhood Chain', () => {
    const key = poolKeyOf(robinhood, TOKEN);
    expect(key.currency0).toBe(ZERO);
    expect(key.currency1).toBe(TOKEN);
    expect(key).toMatchObject({ fee: 10_000, tickSpacing: 200, hooks: robinhood.contracts.hook });
  });

  it('sorts the token before USDC on Arc when its address is lower', () => {
    expect(poolKeyOf(arc, LOW_TOKEN).currency0).toBe(LOW_TOKEN);
    expect(poolKeyOf(arc, TOKEN).currency0).toBe(arc.poolQuote);
  });
});

describe('applySlippage', () => {
  it('takes basis points off and never returns 0', () => {
    expect(applySlippage(10_000n, 100)).toBe(9_900n);
    expect(() => applySlippage(1n, 100)).toThrow(/too small/);
    expect(() => applySlippage(100n, 10_000)).toThrow(/slippageBps/);
  });
});

describe('getTokenState', () => {
  it('reports a curve token, a full curve and a graduated token', async () => {
    const launch = (graduated: boolean) => [TOKEN, CURVE, CREATOR, 1n, graduated];
    expect(
      (
        await getTokenState(
          publicClient({ launches: launch(false), graduated: false }),
          robinhood,
          TOKEN,
        )
      ).phase,
    ).toBe('curve');
    expect(
      (
        await getTokenState(
          publicClient({ launches: launch(false), graduated: true }),
          robinhood,
          TOKEN,
        )
      ).phase,
    ).toBe('graduating');
    expect(
      (await getTokenState(publicClient({ launches: launch(true) }), robinhood, TOKEN)).phase,
    ).toBe('pool');
  });

  it('rejects a token the factory did not launch', async () => {
    const client = publicClient({ launches: [ZERO, ZERO, ZERO, 0n, false] });
    await expect(getTokenState(client, robinhood, TOKEN)).rejects.toThrow(/not launched/);
    const arcClient = publicClient({ launches: [ZERO, ZERO, '0x', 0n, false] });
    await expect(getTokenState(arcClient, arc, TOKEN)).rejects.toThrow(/not launched/);
  });
});

describe('trading', () => {
  const curveReads = {
    launches: [TOKEN, CURVE, CREATOR, 1n, false],
    graduated: false,
    getAmountOutBuy: [1_000n, 0n],
    getAmountOutSell: [2_000n, 0n],
    allowance: 0n,
  };

  it('buys on the curve with the quote less slippage as the floor', async () => {
    const client = publicClient(curveReads);
    const wallet = walletClient(robinhood.chainId);

    await buy(wallet, client, robinhood, { token: TOKEN, amountIn: 5n, slippageBps: 500 });

    expect(wallet.writeContract).toHaveBeenCalledWith(
      expect.objectContaining({ address: CURVE, functionName: 'buy', args: [950n], value: 5n }),
    );
  });

  it('approves exactly the sold amount before a curve sell', async () => {
    const client = publicClient(curveReads);
    const wallet = walletClient(robinhood.chainId);

    await sell(wallet, client, robinhood, { token: TOKEN, amountIn: 700n });

    const [approve, trade] = wallet.writeContract.mock.calls.map((c) => c[0]);
    expect(approve).toMatchObject({ address: TOKEN, functionName: 'approve', args: [CURVE, 700n] });
    expect(trade).toMatchObject({ functionName: 'sell', args: [700n, 1_980n] });
  });

  it('pays Arc buys in USDC units scaled to native wei', async () => {
    const client = publicClient({ launches: [CREATOR, CURVE, '0x', 0n, false] }, 4_000n);
    const wallet = walletClient(arc.chainId);
    const fiveUsdc = 5n * 10n ** 18n;

    await buy(wallet, client, arc, { token: TOKEN, amountIn: fiveUsdc, slippageBps: 100 });

    const call = wallet.writeContract.mock.calls[0][0];
    expect(call).toMatchObject({ address: arc.contracts.router, functionName: 'swapExactIn' });
    expect(call.args[2]).toBe(5_000_000n); // 5 USDC, 6 decimals
    expect(call.args[3]).toBe(3_960n);
    expect(call.value).toBe(fiveUsdc);
  });

  it('refuses a wallet on another chain', async () => {
    const wallet = walletClient(arc.chainId);
    await expect(
      buy(wallet, publicClient(curveReads), robinhood, { token: TOKEN, amountIn: 1n }),
    ).rejects.toThrow(/wallet is on chain 5042/);
  });

  it('needs an account to quote a pool swap', async () => {
    const client = publicClient({ launches: [CREATOR, CURVE, '0x', 0n, false] });
    await expect(quoteBuy(client, arc, TOKEN, 10n ** 18n)).rejects.toThrow(/options.account/);
  });
});
