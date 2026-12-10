import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { erc20Abi, formatUnits, type WalletClient } from 'viem';
import {
  NATIVE_CURRENCY,
  isAddress,
  type ExternalSwapToken,
  type NetworkConfig,
} from '@goton/shared-types';
import { getPublicClient, waitForReceiptWithFallback } from '@/lib/viem-client';
import { requireConnectedWallet, isUserRejection } from '@/lib/wallet-tx';
import { txErrorMessage } from '@/lib/tx-error';
import { parseAmountToWei } from './useSwap';
import {
  assertApprovalTx,
  assertRouterTx,
  fetchExternalSwapEnabled,
  permitTypedData,
  requestSwapApproval,
  requestSwapBuild,
  requestSwapQuote,
  swapRouterOf,
  type ExternalSwapQuote,
  type ExternalSwapRequestBody,
  type ExternalSwapTx,
} from '@/lib/external-swap';

export type ExternalSwapStep = 'idle' | 'approving' | 'signing' | 'swapping' | 'done';

const QUOTE_DEBOUNCE_MS = 450;
/** Quotes older than this are refreshed before the swap is built (Uniswap's guidance: 30 s). */
const QUOTE_MAX_AGE_MS = 25_000;

const isNative = (address: string) => address.toLowerCase() === NATIVE_CURRENCY;

/** "API 404: No route found" -> "No route found". */
function cleanError(err: unknown): string {
  return txErrorMessage(err).replace(/^API \d+:\s*/, '');
}

/** Reads symbol and decimals of a pasted token address. Null when it is not an ERC-20. */
export async function readSwapToken(
  network: NetworkConfig,
  address: `0x${string}`,
): Promise<ExternalSwapToken | null> {
  const listed = network.externalSwapTokens?.find(
    (t) => t.address.toLowerCase() === address.toLowerCase(),
  );
  if (listed) return listed;
  try {
    const client = getPublicClient(network.chainId);
    const [symbol, decimals] = await Promise.all([
      client.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
      client.readContract({ address, abi: erc20Abi, functionName: 'decimals' }),
    ]);
    return { address, symbol: String(symbol).slice(0, 16), decimals: Number(decimals) };
  } catch {
    return null;
  }
}

/**
 * External swap on `network`, routed by Uniswap. The server checks each request against the
 * security policy and each transaction Uniswap builds; this composable checks the router and the
 * Permit2 request again before the wallet is asked to sign.
 */
export function useExternalSwap(network: Ref<NetworkConfig>, account: Ref<string | null>) {
  const enabled = ref<boolean | null>(null);
  const tokens = computed(() => network.value.externalSwapTokens ?? []);
  const available = computed(() => Boolean(swapRouterOf(network.value)));

  const tokenIn = shallowRef<ExternalSwapToken | null>(null);
  const tokenOut = shallowRef<ExternalSwapToken | null>(null);
  const amount = ref('');
  const slippage = ref(1);

  const quote = shallowRef<ExternalSwapQuote | null>(null);
  const quotedAt = ref(0);
  const quoting = ref(false);
  const quoteError = ref<string | null>(null);
  const balanceIn = ref<bigint | null>(null);

  const step = ref<ExternalSwapStep>('idle');
  const swapError = ref<string | null>(null);
  const txHash = ref<`0x${string}` | null>(null);

  const amountIn = computed(() =>
    tokenIn.value ? parseAmountToWei(amount.value, tokenIn.value.decimals) : 0n,
  );
  const amountOutText = computed(() => {
    if (!quote.value?.amountOut || !tokenOut.value) return '';
    return formatUnits(BigInt(quote.value.amountOut), tokenOut.value.decimals);
  });
  const insufficient = computed(
    () => balanceIn.value !== null && amountIn.value > 0n && amountIn.value > balanceIn.value,
  );
  const busy = computed(() => step.value !== 'idle' && step.value !== 'done');

  function resetTokens() {
    const list = tokens.value;
    tokenIn.value = list[0] ?? null;
    tokenOut.value = list.find((t) => /^USD/i.test(t.symbol) && t !== list[0]) ?? list[1] ?? null;
    quote.value = null;
    amount.value = '';
  }

  function flip() {
    [tokenIn.value, tokenOut.value] = [tokenOut.value, tokenIn.value];
    amount.value = '';
    quote.value = null;
  }

  async function refreshBalance() {
    balanceIn.value = null;
    const token = tokenIn.value;
    const owner = account.value;
    if (!token || !owner || !isAddress(owner)) return;
    try {
      const client = getPublicClient(network.value.chainId);
      balanceIn.value = isNative(token.address)
        ? await client.getBalance({ address: owner })
        : await client.readContract({
            address: token.address,
            abi: erc20Abi,
            functionName: 'balanceOf',
            args: [owner],
          });
    } catch {
      balanceIn.value = null;
    }
  }

  function requestBody(): ExternalSwapRequestBody | null {
    const owner = account.value;
    if (!tokenIn.value || !tokenOut.value || !owner || !isAddress(owner)) return null;
    if (amountIn.value <= 0n) return null;
    return {
      chainId: network.value.chainId,
      swapper: owner,
      tokenIn: tokenIn.value.address,
      tokenOut: tokenOut.value.address,
      amountIn: amountIn.value.toString(),
      slippagePercent: slippage.value,
    };
  }

  let quoteSeq = 0;
  let quoteTimer: ReturnType<typeof setTimeout> | undefined;

  async function loadQuote(): Promise<ExternalSwapQuote | null> {
    const body = requestBody();
    const seq = ++quoteSeq;
    if (!body || !enabled.value) {
      quote.value = null;
      quoteError.value = null;
      return null;
    }
    quoting.value = true;
    quoteError.value = null;
    try {
      const res = await requestSwapQuote(body);
      if (seq !== quoteSeq) return null;
      quote.value = res;
      quotedAt.value = Date.now();
      return res;
    } catch (err) {
      if (seq === quoteSeq) {
        quote.value = null;
        quoteError.value = cleanError(err);
      }
      return null;
    } finally {
      if (seq === quoteSeq) quoting.value = false;
    }
  }

  watch([tokenIn, tokenOut, amount, slippage, account, () => network.value.chainId], () => {
    clearTimeout(quoteTimer);
    quote.value = null;
    quoteTimer = setTimeout(loadQuote, QUOTE_DEBOUNCE_MS);
  });
  watch([tokenIn, account, () => network.value.chainId], refreshBalance);
  watch(() => network.value.chainId, resetTokens);

  async function init() {
    resetTokens();
    enabled.value = await fetchExternalSwapEnabled();
    await refreshBalance();
  }

  async function send(wallet: WalletClient, from: `0x${string}`, tx: ExternalSwapTx) {
    const hash = await wallet.sendTransaction({
      account: from,
      chain: wallet.chain,
      to: tx.to,
      data: tx.data,
      value: BigInt(tx.value || '0'),
      ...(tx.gasLimit ? { gas: BigInt(tx.gasLimit) } : {}),
    });
    const receipt = await waitForReceiptWithFallback(
      getPublicClient(network.value.chainId),
      hash,
      wallet,
    );
    if (receipt?.status === 'reverted') throw new Error(`Transaction reverted: ${hash}`);
    return hash;
  }

  async function executeSwap(): Promise<`0x${string}` | null> {
    swapError.value = null;
    txHash.value = null;
    const body = requestBody();
    if (!body || !tokenIn.value) return null;
    const net = network.value;
    try {
      const { walletClient, account: from } = await requireConnectedWallet(net);
      if (from.toLowerCase() !== body.swapper.toLowerCase()) {
        throw new Error('Reconnect your wallet and retry');
      }

      // 1. One-time approval of the input token to Permit2.
      if (!isNative(body.tokenIn)) {
        step.value = 'approving';
        const { approval } = await requestSwapApproval(body);
        if (approval) {
          assertApprovalTx(approval, body.tokenIn);
          await send(walletClient, from, approval);
        }
      }

      // 2. A fresh quote, and the Permit2 signature it asks for.
      let current = quote.value;
      if (!current || Date.now() - quotedAt.value > QUOTE_MAX_AGE_MS) current = await loadQuote();
      if (!current) throw new Error(quoteError.value ?? 'No route found for this swap');
      let signature: `0x${string}` | undefined;
      if (current.permitData) {
        step.value = 'signing';
        const typed = permitTypedData(current.permitData, net, body.tokenIn);
        signature = await walletClient.signTypedData({
          account: from,
          domain: typed.domain,
          types: typed.types,
          primaryType: typed.primaryType,
          message: typed.message,
        } as Parameters<WalletClient['signTypedData']>[0]);
      }

      // 3. The swap transaction, checked by the API and again here.
      step.value = 'swapping';
      const { transaction } = await requestSwapBuild({
        ...body,
        quote: current.quote,
        ...(signature && current.permitData ? { signature, permitData: current.permitData } : {}),
      });
      assertRouterTx(transaction, net);
      const hash = await send(walletClient, from, transaction);
      txHash.value = hash;
      step.value = 'done';
      amount.value = '';
      quote.value = null;
      await refreshBalance();
      return hash;
    } catch (err) {
      step.value = 'idle';
      if (!isUserRejection(err)) swapError.value = cleanError(err);
      return null;
    }
  }

  return {
    enabled,
    available,
    tokens,
    tokenIn,
    tokenOut,
    amount,
    slippage,
    quote,
    quoting,
    quoteError,
    amountOutText,
    balanceIn,
    insufficient,
    step,
    busy,
    swapError,
    txHash,
    init,
    flip,
    refreshBalance,
    executeSwap,
  };
}
