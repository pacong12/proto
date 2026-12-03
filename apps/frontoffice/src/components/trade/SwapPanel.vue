<template>
  <div
    id="swap-panel-container"
    class="xl:col-start-2 xl:row-start-1 xl:row-span-3 w-full shrink-0 xl:sticky xl:top-20 space-y-4"
  >
    <div class="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
      <!-- Swap panel form wrapper -->
      <div class="p-5 sm:p-6 space-y-4">
        <!-- Order type tabs (Market / Limit / TP-SL) and, when not Market, its form instead -->
        <slot name="order-type" />
        <template v-if="!$slots['alternate-form']">
          <!-- Wrong network warning banner -->
          <div
            v-if="isConnected && activeNetwork.chainId !== tokenNetwork.chainId"
            class="px-3 py-2.5 rounded-xl bg-black border border-border text-xs text-foreground flex items-center gap-2"
          >
            <AlertCircle class="w-3.5 h-3.5 shrink-0" />
            <span>Switch to {{ tokenNetwork.name }} to trade.</span>
          </div>

          <!-- Buy / Sell tabs + Slippage gear in ONE row (Semantic Colors) -->
          <div class="flex items-center justify-between gap-3">
            <div class="inline-flex rounded-xl border border-border bg-black p-1 w-full gap-1">
              <Button
                size="sm"
                class="flex-1 h-8 text-xs font-sans font-bold rounded-lg transition-all"
                :class="
                  isBuy
                    ? 'bg-emerald-500 text-white shadow-sm hover:bg-emerald-600'
                    : 'text-muted-foreground hover:text-foreground bg-transparent'
                "
                @click="$emit('update:tradeTab', 'buy')"
              >
                {{ t('buy') }}
              </Button>
              <Button
                size="sm"
                class="flex-1 h-8 text-xs font-sans font-bold rounded-lg transition-all"
                :class="
                  !isBuy
                    ? 'bg-rose-500 text-white shadow-sm hover:bg-rose-600'
                    : 'text-muted-foreground hover:text-foreground bg-transparent'
                "
                @click="$emit('update:tradeTab', 'sell')"
              >
                {{ t('sell') }}
              </Button>
            </div>

            <!-- Slippage Popover -->
            <Popover>
              <PopoverTrigger as-child>
                <button
                  type="button"
                  class="flex items-center justify-center w-8 h-8 rounded-xl border border-border bg-black text-muted-foreground hover:text-foreground transition cursor-pointer shrink-0"
                  :class="
                    slippage > slippageWarnThreshold ? 'text-amber-500 border-amber-500/40' : ''
                  "
                  :title="t('slippageSettings')"
                >
                  <Settings class="w-3.5 h-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                class="w-64 p-3.5 bg-black border border-border text-foreground rounded-2xl shadow-xl text-xs"
                align="end"
              >
                <div class="space-y-3">
                  <div class="flex items-center justify-between">
                    <span class="font-bold text-xs">{{ t('slippageTolerance') }}</span>
                    <span
                      class="text-xs"
                      :class="
                        slippage > slippageWarnThreshold ? 'text-amber-500' : 'text-foreground'
                      "
                    >
                      {{ slippage }}%
                    </span>
                  </div>

                  <div class="flex gap-1.5">
                    <button
                      v-for="preset in [0.5, 1.0, 2.5, 5.0]"
                      :key="preset"
                      type="button"
                      class="flex-1 py-1 rounded-lg border text-xs font-medium transition cursor-pointer"
                      :class="
                        !isCustomSlippage && slippage === preset
                          ? 'bg-foreground text-background font-bold border-foreground shadow-2xs'
                          : 'border-border bg-black text-muted-foreground hover:text-foreground hover:bg-zinc-900'
                      "
                      @click="selectSlippage(preset)"
                    >
                      {{ preset }}%
                    </button>
                  </div>

                  <div class="flex items-center gap-2 pt-1">
                    <div class="relative flex-1">
                      <Input
                        :model-value="customSlippageInput"
                        type="number"
                        step="0.1"
                        min="0.1"
                        max="49"
                        :placeholder="t('customSlippage')"
                        class="h-7 text-xs pr-6 bg-black border-input"
                        @update:model-value="$emit('update:customSlippageInput', String($event))"
                      />
                      <span
                        class="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
                      >
                        %
                      </span>
                    </div>
                    <button
                      type="button"
                      class="text-xs text-muted-foreground hover:text-foreground underline cursor-pointer"
                      @click="selectSlippage(1.0)"
                    >
                      {{ t('auto') }}
                    </button>
                  </div>

                  <div
                    v-if="slippage > slippageWarnThreshold"
                    class="flex items-start gap-1.5 text-xs text-amber-500 bg-amber-500/10 border border-amber-500/30 p-2 rounded-xl"
                  >
                    <AlertCircle class="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{{ t('highSlippageRisk') }}</span>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <!-- You Pay input -->
          <div class="space-y-2">
            <div class="flex justify-between items-center text-xs text-muted-foreground font-sans">
              <div class="flex items-center gap-2">
                <span>{{ t('youPay') }}</span>
                <div
                  v-if="isBuy"
                  class="flex items-center bg-black p-0.5 rounded-lg border border-border text-xs font-bold"
                >
                  <button
                    type="button"
                    class="px-1.5 py-0.5 rounded transition cursor-pointer"
                    :class="
                      !payInUsd
                        ? 'bg-card text-foreground shadow-2xs border border-border/80'
                        : 'text-muted-foreground hover:text-foreground'
                    "
                    @click="$emit('update:payInUsd', false)"
                  >
                    {{ currencySymbol }}
                  </button>
                  <button
                    type="button"
                    class="px-1.5 py-0.5 rounded transition cursor-pointer"
                    :class="
                      payInUsd
                        ? 'bg-card text-foreground shadow-2xs border border-border/80'
                        : 'text-muted-foreground hover:text-foreground'
                    "
                    @click="$emit('update:payInUsd', true)"
                  >
                    USD
                  </button>
                </div>
              </div>
              <div class="flex items-center gap-1.5 text-xs">
                <span class="text-muted-foreground">{{ t('bal') }}</span>
                <span
                  v-if="!isBuy && isTokenBalanceLoading"
                  class="animate-pulse font-bold text-foreground"
                >
                  ...
                </span>
                <span v-else class="font-bold text-foreground">
                  {{
                    isBuy
                      ? formatQuoteBalance(balanceWei, currencySymbol)
                      : formatTokenBalance(userTokenBalance, currentToken.decimals || 18)
                  }}
                </span>
                <span class="text-muted-foreground">
                  {{ isBuy ? currencySymbol : currentToken.symbol }}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  class="h-5 px-1 text-xs font-bold text-primary hover:text-primary/80 uppercase"
                  @click="$emit('applyPercentage', 100)"
                >
                  MAX
                </Button>
              </div>
            </div>
            <div class="relative">
              <Input
                :model-value="amountIn"
                type="number"
                step="any"
                placeholder="0.0"
                class="text-sm sm:text-base font-semibold text-foreground bg-black border-input h-11 pr-20 rounded-xl"
                @update:model-value="$emit('update:amountIn', String($event))"
              />
              <div
                class="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-black px-2 py-1 rounded-lg border border-border"
              >
                <span class="text-xs font-bold text-foreground">
                  {{ isBuy ? (payInUsd ? 'USD' : currencySymbol) : currentToken.symbol }}
                </span>
              </div>
            </div>

            <!-- Buy Mode: Preset nominals only -->
            <div v-if="isBuy" class="grid grid-cols-4 gap-1.5 pt-0.5">
              <Button
                v-for="presetVal in activeBuyPresets"
                :key="presetVal"
                variant="outline"
                size="sm"
                class="h-8 text-xs font-medium rounded-lg border-border bg-black hover:bg-zinc-900"
                @click="$emit('applyQuickBuy', String(presetVal))"
              >
                {{ payInUsd ? '$' + presetVal : presetVal }}
              </Button>
            </div>

            <!-- Sell Mode: Percentage buttons only -->
            <div v-else class="grid grid-cols-4 gap-1.5 pt-0.5">
              <Button
                v-for="percent in [25, 50, 75, 100]"
                :key="percent"
                variant="outline"
                size="sm"
                class="h-8 text-xs font-medium rounded-lg border-border bg-black hover:bg-zinc-900"
                @click="$emit('applyPercentage', percent)"
              >
                {{ percent === 100 ? 'Max' : `${percent}%` }}
              </Button>
            </div>
          </div>

          <!-- You receive output -->
          <div class="space-y-1.5">
            <div class="flex justify-between items-center text-xs text-muted-foreground font-sans">
              <span>{{ t('youReceive') }}</span>
            </div>
            <div
              class="w-full rounded-xl border border-border bg-black px-3 py-2 min-h-[44px] flex items-center justify-between gap-3"
            >
              <div class="flex items-center gap-2 min-w-0">
                <OptimizedImage
                  v-if="isBuy"
                  :src="currentToken.logo"
                  :alt="currentToken.name"
                  :fallback-text="currentToken.symbol"
                  :width="24"
                  :height="24"
                  class="rounded-md border border-border object-cover shrink-0 w-6 h-6"
                />
                <div
                  v-else
                  class="w-6 h-6 rounded-full bg-black flex items-center justify-center text-xs font-bold border border-border shrink-0"
                >
                  {{ currencySymbol.slice(0, 3) }}
                </div>
                <span class="text-sm sm:text-base font-semibold text-foreground truncate">
                  {{ estimatedOutputAmount }}
                </span>
              </div>
              <div
                class="flex items-center gap-1 bg-black px-2 py-0.5 rounded-lg border border-border shrink-0"
              >
                <span class="text-xs text-foreground font-bold">
                  {{ isBuy ? currentToken.symbol : currencySymbol }}
                </span>
              </div>
            </div>
          </div>

          <!-- Transaction Summary Strip -->
          <div class="pt-2 border-t border-border/60 space-y-1.5 text-xs font-sans">
            <div class="flex items-center justify-between text-muted-foreground">
              <span>{{ t('priceImpact') }}</span>
              <span
                class="font-medium"
                :class="
                  (priceImpact ?? 0) >= PRICE_IMPACT_WARN ? 'text-amber-500' : 'text-foreground'
                "
              >
                {{ formatPriceImpact(priceImpact) }}
              </span>
            </div>
            <div class="flex items-center justify-between text-muted-foreground">
              <span>{{ t('slippageTolerance') }}</span>
              <span
                class="font-semibold"
                :class="slippage > slippageWarnThreshold ? 'text-amber-500' : 'text-foreground'"
              >
                {{ slippage }}%
              </span>
            </div>
            <div
              v-if="onchainTaxConfig.buyTaxBps > 0 || onchainTaxConfig.sellTaxBps > 0"
              class="flex items-center justify-between text-muted-foreground"
            >
              <span>{{ t('tradingTax') }}</span>
              <span class="font-medium text-foreground">
                {{ isBuy ? onchainTaxConfig.buyTaxBps / 100 : onchainTaxConfig.sellTaxBps / 100 }}%
              </span>
            </div>
          </div>

          <!-- High-slippage inline warning -->
          <div
            v-if="
              slippage > slippageWarnThreshold &&
              isConnected &&
              activeNetwork.chainId !== tokenNetwork.chainId
            "
            class="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-500"
          >
            <AlertCircle class="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Slippage is set to <strong>{{ slippage }}%</strong> — high sandwich attack risk. Lower
              it in the settings above or proceed with caution.
            </span>
          </div>

          <!-- CTA Swap button with Semantic Colors -->
          <Button
            v-if="!isConnected"
            class="w-full font-sans font-bold h-12 cursor-pointer rounded-xl text-sm shadow-md"
            @click="$emit('openWallet')"
          >
            {{ t('connectWallet') }}
          </Button>
          <Button
            v-else-if="activeNetwork.chainId !== tokenNetwork.chainId"
            variant="outline"
            class="w-full font-sans font-bold h-12 cursor-pointer rounded-xl text-sm border-amber-500 text-amber-500"
            @click="$emit('switchNetwork')"
          >
            Switch to {{ tokenNetwork.name }}
          </Button>
          <Button
            v-else
            ref="swapButton"
            v-ripple
            :disabled="isSwapDisabled"
            class="w-full font-sans font-bold h-12 cursor-pointer rounded-xl text-sm transition shadow-md"
            :class="
              isBuy
                ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/20'
                : 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20'
            "
            @click="$emit('executeSwap')"
          >
            <Loader2 v-if="isSwapping" class="w-4 h-4 mr-2 animate-spin" />
            <CheckDraw v-else-if="showSwapCheck" class="w-4 h-4 mr-2" />
            <ArrowUpDown v-else class="w-4 h-4 mr-2" />
            {{ swapButtonText }}
          </Button>
        </template>
        <slot v-else name="alternate-form" />
      </div>
    </div>
    <!-- Your position, holder dividends and the token's creator fees: one quiet card. -->
    <div
      v-if="
        (isConnected &&
          (userHoldingTokensCount > 0 ||
            closedPosition ||
            hasDividends ||
            isDividendsConfigured)) ||
        creatorFeesFormatted
      "
      class="rounded-2xl border border-border bg-card p-4 text-xs divide-y divide-border/60 [&>*]:py-3 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0"
    >
      <!-- Holding -->
      <div v-if="userHoldingTokensCount > 0" class="flex items-start justify-between gap-3">
        <div class="min-w-0 space-y-0.5">
          <span class="text-muted-foreground block">{{ t('yourHoldings') }}</span>
          <span class="font-semibold text-foreground text-sm tabular-nums block truncate">
            {{ formatTokenBalance(userTokenBalance, currentToken.decimals || 18) }}
            {{ currentToken.symbol }}
          </span>
          <span class="text-muted-foreground tabular-nums block">
            {{ formatCompactUsd(userHoldingUsd) }}
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          class="h-8 px-2.5 text-xs gap-1.5 rounded-lg cursor-pointer shrink-0"
          @click="$emit('openPnlCard')"
        >
          <Share2 class="w-3.5 h-3.5" />
          <span>{{ t('pnlShare') }}</span>
        </Button>
      </div>

      <!-- Closed position: everything sold, its PnL can still be shared -->
      <div v-else-if="closedPosition" class="flex items-center justify-between gap-3">
        <div class="min-w-0 space-y-0.5">
          <span class="text-muted-foreground block">{{ t('pnlClosedPosition') }}</span>
          <span
            class="font-semibold text-sm tabular-nums"
            :class="closedPosition.pnl.totalUsd < 0 ? 'text-rose-500' : 'text-emerald-500'"
          >
            {{ formatSignedUsd(closedPosition.pnl.totalUsd) }}
            <span class="text-xs">{{ formatSignedPercent(closedPosition.pnl.percent) }}</span>
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          class="h-8 px-2.5 text-xs gap-1.5 rounded-lg cursor-pointer shrink-0"
          @click="$emit('openPnlCard')"
        >
          <Share2 class="w-3.5 h-3.5" />
          <span>{{ t('pnlShare') }}</span>
        </Button>
      </div>

      <!-- Holder dividends -->
      <div
        v-if="isConnected && (hasDividends || isDividendsConfigured)"
        class="flex items-center justify-between gap-3"
      >
        <div class="min-w-0 space-y-0.5">
          <span class="text-muted-foreground block">{{ t('holderDividends') }}</span>
          <span class="font-semibold text-foreground text-sm tabular-nums block">
            {{ unclaimedDividendFormatted || '0.0000' }} {{ currencySymbol }}
          </span>
          <span class="text-muted-foreground block">
            {{
              Number(unclaimedDividendFormatted || 0) > 0
                ? t('dividendsAccumulated')
                : t('dividendsAwaiting')
            }}
          </span>
        </div>
        <Button
          size="sm"
          class="h-8 px-3 text-xs font-semibold rounded-lg cursor-pointer shrink-0"
          :disabled="isClaimingDividends || Number(unclaimedDividendFormatted || 0) <= 0"
          @click="$emit('claimDividends')"
        >
          <Loader2 v-if="isClaimingDividends" class="w-3 h-3 animate-spin mr-1" />
          <span>{{ t('claim') }}</span>
        </Button>
      </div>

      <!-- Creator fees: everyone sees them, only the creator (or their recipient) claims -->
      <div v-if="creatorFeesFormatted" class="space-y-2.5">
        <span class="text-muted-foreground block">{{ t('creatorFeesLabel') }}</span>
        <dl class="space-y-1.5">
          <div v-if="creatorFeesDetail" class="flex items-center justify-between gap-3">
            <dt class="text-muted-foreground">{{ t('creatorFeesPaidTo') }}</dt>
            <dd class="font-mono text-foreground">
              <a
                v-if="creatorFeesDetail.recipientUrl"
                :href="creatorFeesDetail.recipientUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="hover:underline"
                :title="creatorFeesDetail.recipient"
              >
                {{ shortenAddress(creatorFeesDetail.recipient, 8, 4) }}
              </a>
              <span v-else :title="creatorFeesDetail.recipient">
                {{ shortenAddress(creatorFeesDetail.recipient, 8, 4) }}
              </span>
            </dd>
          </div>
          <div v-if="creatorFeesDetail?.earned" class="flex items-center justify-between gap-3">
            <dt class="text-muted-foreground">{{ t('creatorFeesEarned') }}</dt>
            <dd class="tabular-nums text-foreground">
              {{ creatorFeesDetail.earned }} {{ currencySymbol }}
            </dd>
          </div>
          <div v-if="creatorFeesDetail?.claimed" class="flex items-center justify-between gap-3">
            <dt class="text-muted-foreground">{{ t('creatorFeesClaimed') }}</dt>
            <dd class="tabular-nums text-foreground">
              {{ creatorFeesDetail.claimed }} {{ currencySymbol }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-muted-foreground">{{ t('creatorFeesClaimable') }}</dt>
            <dd class="font-semibold text-foreground text-sm tabular-nums">
              {{ creatorFeesFormatted }} {{ currencySymbol }}
            </dd>
          </div>
        </dl>
        <Button
          v-if="canClaimCreatorFees"
          size="sm"
          class="w-full h-8 text-xs font-semibold rounded-lg cursor-pointer"
          :disabled="isClaimingCreatorFees || Number(creatorFeesFormatted) <= 0"
          @click="$emit('claimCreatorFees')"
        >
          <Loader2 v-if="isClaimingCreatorFees" class="w-3 h-3 animate-spin mr-1" />
          <span>{{ t('claimFees') }}</span>
        </Button>
        <p class="text-muted-foreground leading-relaxed">{{ t('creatorFeesClaimRule') }}</p>
      </div>
    </div>
    <slot name="after-card" />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { AlertCircle, Settings, ArrowUpDown, Loader2, Share2 } from 'lucide-vue-next';
import { CheckDraw } from '@/components/motion';
import { vRipple } from '@/composables/motion';
import { celebrateFrom } from '@/lib/celebrate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import { useI18n } from '@/lib/i18n';
import { formatPriceImpact } from '@/lib/pool-preview';
import {
  formatCompactUsd,
  formatQuoteBalance,
  formatTokenBalance,
  shortenAddress,
} from '@/lib/utils';
import type { CreatorFeesDetail } from '@/composables/trade/useTradeCreatorFees';
import type { LaunchedTokenEntity, NetworkConfig, PnlShare } from '@goton/shared-types';
import { formatSignedPercent, formatSignedUsd } from '@/composables/usePnlShare';

interface Props {
  currentToken: LaunchedTokenEntity;
  currencySymbol?: string;
  tokenNetwork: NetworkConfig;
  activeNetwork: NetworkConfig;
  isConnected: boolean;
  isBuy: boolean;
  userHoldingTokensCount: number;
  userTokenBalance: bigint;
  userHoldingUsd: number;
  /** The wallet's position here once it sold everything, to share its PnL. */
  closedPosition?: PnlShare | null;
  balanceWei: bigint;
  amountIn: string;
  payInUsd: boolean;
  isTokenBalanceLoading: boolean;
  activeBuyPresets: (string | number)[];
  estimatedOutputAmount: string;
  /** Share of the output lost to moving the price (0 to 1); null when it could not be measured. */
  priceImpact?: number | null;
  slippage: number;
  isCustomSlippage: boolean;
  customSlippageInput: string;
  slippageWarnThreshold?: number;
  onchainTaxConfig: { buyTaxBps: number; sellTaxBps: number };
  isSwapDisabled: boolean;
  isSwapping: boolean;
  /** Hash of the last confirmed swap; a new one shows a drawn check and a small burst. */
  swapSuccessTx?: string | null;
  swapButtonText: string;
  unclaimedDividendFormatted?: string;
  isClaimingDividends?: boolean;
  isDividendsConfigured?: boolean;
  hasDividends?: boolean;
  /** The token's creator fees, shown to everyone; null before it has a fee splitter. */
  creatorFeesFormatted?: string | null;
  /** Where the creator fees go and their running totals; null until they are read. */
  creatorFeesDetail?: CreatorFeesDetail | null;
  canClaimCreatorFees?: boolean;
  isClaimingCreatorFees?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  currencySymbol: 'ETH',
  slippageWarnThreshold: 5.0,
  swapSuccessTx: null,
});

const swapButton = ref<{ $el?: Element } | null>(null);
const showSwapCheck = ref(false);
let checkTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => props.swapSuccessTx,
  (hash) => {
    if (!hash) return;
    showSwapCheck.value = true;
    celebrateFrom(swapButton.value?.$el, { count: 36 });
    clearTimeout(checkTimer);
    checkTimer = setTimeout(() => (showSwapCheck.value = false), 1_800);
  },
);

const emit = defineEmits<{
  (e: 'update:tradeTab', tab: 'buy' | 'sell'): void;
  (e: 'update:amountIn', val: string): void;
  (e: 'update:payInUsd', val: boolean): void;
  (e: 'update:slippage', val: number): void;
  (e: 'update:isCustomSlippage', val: boolean): void;
  (e: 'update:customSlippageInput', val: string): void;
  (e: 'applyPercentage', percent: number): void;
  (e: 'applyQuickBuy', val: string): void;
  (e: 'openWallet'): void;
  (e: 'switchNetwork'): void;
  (e: 'executeSwap'): void;
  (e: 'claimDividends'): void;
  (e: 'claimCreatorFees'): void;
  (e: 'openPnlCard'): void;
}>();

const { t } = useI18n();

const PRICE_IMPACT_WARN = 0.05;

function selectSlippage(preset: number) {
  emit('update:slippage', preset);
  emit('update:isCustomSlippage', false);
  emit('update:customSlippageInput', '');
}
</script>
