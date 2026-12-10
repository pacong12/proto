<template>
  <div class="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
    <div class="p-5 sm:p-6 space-y-4">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h1 class="text-lg font-bold text-foreground">{{ t('swap') }}</h1>
          <p class="text-xs text-muted-foreground">
            {{ t('swapRoutedBy') }} &middot; {{ network.name }}
          </p>
        </div>
        <div class="inline-flex rounded-xl border border-border bg-black p-1 gap-1">
          <button
            v-for="preset in SLIPPAGE_PRESETS"
            :key="preset"
            type="button"
            class="px-2 h-7 rounded-lg text-xs font-medium transition cursor-pointer"
            :class="
              swap.slippage.value === preset
                ? 'bg-foreground text-background font-bold'
                : 'text-muted-foreground hover:text-foreground'
            "
            :title="t('slippageTolerance')"
            @click="swap.slippage.value = preset"
          >
            {{ preset }}%
          </button>
        </div>
      </div>

      <div
        v-if="!swap.available.value || swap.enabled.value === false"
        class="px-3 py-3 rounded-xl bg-black border border-border text-xs text-foreground flex items-center gap-2"
      >
        <AlertCircle class="w-3.5 h-3.5 shrink-0" />
        <span>
          {{
            swap.available.value
              ? t('swapDisabled')
              : t('swapUnavailable', { network: network.name })
          }}
        </span>
      </div>

      <template v-else>
        <!-- You pay -->
        <div class="rounded-xl border border-border bg-black p-3.5 space-y-2">
          <div class="flex items-center justify-between text-xs text-muted-foreground">
            <span>{{ t('swapPay') }}</span>
            <button
              v-if="balanceText"
              type="button"
              class="hover:text-foreground transition cursor-pointer"
              @click="useMax"
            >
              {{ t('swapBalance', { amount: balanceText }) }}
              <span class="ml-1 font-bold text-foreground">{{ t('swapMax') }}</span>
            </button>
          </div>
          <div class="flex items-center gap-2">
            <input
              v-model="swap.amount.value"
              inputmode="decimal"
              placeholder="0"
              class="min-w-0 flex-1 bg-transparent text-2xl font-semibold text-foreground outline-none placeholder:text-muted-foreground"
              :aria-label="t('swapPay')"
            />
            <select
              :value="swap.tokenIn.value?.address ?? ''"
              class="h-9 rounded-xl border border-border bg-card px-2.5 text-sm font-semibold text-foreground cursor-pointer"
              :aria-label="t('swapSelectToken')"
              @change="pick('in', ($event.target as HTMLSelectElement).value)"
            >
              <option v-for="tk in choices" :key="tk.address" :value="tk.address">
                {{ tk.symbol }}
              </option>
            </select>
          </div>
        </div>

        <div class="flex justify-center -my-2">
          <button
            type="button"
            class="w-8 h-8 rounded-xl border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground transition cursor-pointer"
            :title="t('swapFlip')"
            :aria-label="t('swapFlip')"
            @click="swap.flip()"
          >
            <ArrowDownUp class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- You receive -->
        <div class="rounded-xl border border-border bg-black p-3.5 space-y-2">
          <div class="text-xs text-muted-foreground">{{ t('swapReceive') }}</div>
          <div class="flex items-center gap-2">
            <div
              class="min-w-0 flex-1 truncate text-2xl font-semibold"
              :class="swap.amountOutText.value ? 'text-foreground' : 'text-muted-foreground'"
            >
              <span v-if="swap.quoting.value" class="text-sm">{{ t('swapQuoting') }}</span>
              <span v-else>{{ formatOut(swap.amountOutText.value) || '0' }}</span>
            </div>
            <select
              :value="swap.tokenOut.value?.address ?? ''"
              class="h-9 rounded-xl border border-border bg-card px-2.5 text-sm font-semibold text-foreground cursor-pointer"
              :aria-label="t('swapSelectToken')"
              @change="pick('out', ($event.target as HTMLSelectElement).value)"
            >
              <option v-for="tk in choices" :key="tk.address" :value="tk.address">
                {{ tk.symbol }}
              </option>
            </select>
          </div>
          <input
            v-model="pasted"
            spellcheck="false"
            :placeholder="t('swapPasteToken')"
            class="w-full h-8 rounded-lg border border-border bg-card px-2.5 text-xs font-mono text-foreground outline-none placeholder:text-muted-foreground"
          />
          <p v-if="pastedError" class="text-xs text-rose-400">{{ pastedError }}</p>
        </div>

        <p v-if="swap.quoteError.value" class="text-xs text-rose-400">
          {{ swap.quoteError.value }}
        </p>
        <p v-if="swap.swapError.value" class="text-xs text-rose-400">
          {{ swap.swapError.value }}
        </p>

        <Button
          v-if="!isConnected"
          class="w-full h-11 rounded-xl font-bold"
          @click="connectWallet()"
        >
          {{ t('connectWallet') }}
        </Button>
        <Button
          v-else
          class="w-full h-11 rounded-xl font-bold"
          :disabled="!canSwap"
          @click="swap.executeSwap()"
        >
          {{ buttonText }}
        </Button>

        <a
          v-if="swap.txHash.value"
          :href="`${network.blockExplorer}/tx/${swap.txHash.value}`"
          target="_blank"
          rel="noopener noreferrer"
          class="block text-center text-xs text-emerald-400 hover:underline"
        >
          {{ t('swapDone') }} &middot; {{ t('swapViewTx') }}
        </a>
      </template>

      <p class="text-[11px] leading-relaxed text-muted-foreground">{{ t('swapNote') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { formatUnits } from 'viem';
import { AlertCircle, ArrowDownUp } from 'lucide-vue-next';
import { isAddress, type ExternalSwapToken } from '@goton/shared-types';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n';
import { useWallet } from '@/composables/useWallet';
import { readSwapToken, useExternalSwap } from '@/composables/useExternalSwap';

const SLIPPAGE_PRESETS = [0.5, 1, 3] as const;

const props = defineProps<{ initialTokenOut?: string }>();

const { t } = useI18n();
const { account, isConnected, activeNetwork, connectWallet } = useWallet();
const network = computed(() => activeNetwork.value);
const swap = useExternalSwap(network, account);

/** A token pasted by address, added to the choices for this chain. */
const custom = shallowRef<ExternalSwapToken | null>(null);
const pasted = ref(props.initialTokenOut ?? '');
const pastedError = ref<string | null>(null);

const choices = computed(() => {
  const list = [...swap.tokens.value];
  for (const tk of [custom.value, swap.tokenIn.value, swap.tokenOut.value]) {
    if (tk && !list.some((l) => l.address.toLowerCase() === tk.address.toLowerCase()))
      list.push(tk);
  }
  return list;
});

function pick(side: 'in' | 'out', address: string) {
  const token = choices.value.find((tk) => tk.address.toLowerCase() === address.toLowerCase());
  if (!token) return;
  const other = side === 'in' ? swap.tokenOut : swap.tokenIn;
  const target = side === 'in' ? swap.tokenIn : swap.tokenOut;
  if (other.value?.address.toLowerCase() === token.address.toLowerCase()) {
    swap.flip();
    return;
  }
  target.value = token;
}

/** Reads the pasted address on the current chain and selects it as the token to receive. */
async function applyPasted() {
  pastedError.value = null;
  custom.value = null;
  const text = pasted.value.trim();
  if (!text) return;
  if (!isAddress(text)) {
    pastedError.value = t('swapUnknownToken', { network: network.value.name });
    return;
  }
  const chainId = network.value.chainId;
  const token = await readSwapToken(network.value, text);
  if (pasted.value.trim() !== text || network.value.chainId !== chainId) return;
  if (!token) {
    pastedError.value = t('swapUnknownToken', { network: network.value.name });
    return;
  }
  custom.value = token;
  pick('out', token.address);
}

// The composable resets the tokens on a chain change first, then the pasted token is re-read.
watch([pasted, () => network.value.chainId], applyPasted);

const balanceText = computed(() => {
  const bal = swap.balanceIn.value;
  const tk = swap.tokenIn.value;
  if (bal === null || !tk) return '';
  return `${formatOut(formatUnits(bal, tk.decimals))} ${tk.symbol}`;
});

function useMax() {
  const bal = swap.balanceIn.value;
  const tk = swap.tokenIn.value;
  if (bal === null || !tk) return;
  swap.amount.value = formatUnits(bal, tk.decimals);
}

/** At most 6 decimals, trailing zeros dropped. */
function formatOut(value: string): string {
  if (!value) return '';
  const [whole, frac = ''] = value.split('.');
  const trimmed = frac.slice(0, 6).replace(/0+$/, '');
  return trimmed ? `${whole}.${trimmed}` : whole;
}

const canSwap = computed(
  () =>
    !swap.busy.value &&
    !swap.quoting.value &&
    !swap.insufficient.value &&
    Boolean(swap.quote.value),
);

const buttonText = computed(() => {
  const symbol = swap.tokenIn.value?.symbol ?? '';
  switch (swap.step.value) {
    case 'approving':
      return t('swapApproving', { symbol });
    case 'signing':
      return t('swapSigning');
    case 'swapping':
      return t('swapSending');
  }
  if (!swap.amount.value || Number(swap.amount.value) <= 0) return t('swapEnterAmount');
  if (swap.insufficient.value) return t('swapInsufficient', { symbol });
  if (swap.quoting.value) return t('swapQuoting');
  return t('swap');
});

onMounted(async () => {
  await swap.init();
  // A token from /swap?out=0x..., applied after init has picked the default pair.
  if (pasted.value) await applyPasted();
});
</script>
