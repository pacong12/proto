<template>
  <div
    class="token-panel group/tp rounded-xl border border-border bg-muted/30 hover:border-[#e7239f]/40 hover:bg-muted/50 transition cursor-pointer"
    @click.stop="emit('navigateToToken', call.tokenAddress)"
  >
    <div class="flex items-center gap-3 p-3">
      <div class="relative shrink-0">
        <OptimizedImage
          :src="call.tokenLogo"
          :alt="call.tokenName || 'Token'"
          :fallback-text="call.tokenSymbol || 'TOK'"
          :width="40"
          :height="40"
          class="rounded-xl ring-1 ring-border transition-transform duration-300 group-hover/tp:scale-105"
        />
        <img
          :src="chain.icon"
          :alt="chain.name"
          :title="chain.name"
          class="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-card bg-card object-contain"
        />
      </div>

      <div class="min-w-0 flex-1 leading-tight">
        <div class="flex items-center gap-1">
          <span class="font-semibold text-sm text-foreground truncate">
            ${{ call.tokenSymbol || 'TOKEN' }}
          </span>
          <Button
            variant="ghost"
            size="icon"
            class="w-6 h-6"
            :class="pinned ? 'text-foreground' : 'text-muted-foreground/40 hover:text-foreground'"
            :title="pinned ? 'Unpin coin' : 'Pin to Watchlist'"
            @click.stop="emit('togglePin', call.tokenAddress)"
          >
            <Star class="w-3.5 h-3.5" :class="pinned ? 'fill-foreground' : ''" />
          </Button>
        </div>
        <span class="block text-xs text-muted-foreground truncate">
          {{ call.tokenName }}
          <template v-if="call.tokenMarketCapUsd">
            &middot; MC {{ formatMarketCap(call.tokenMarketCapUsd) }}
          </template>
        </span>
      </div>

      <!-- The caller's position and how it has done since the call. -->
      <dl v-if="position" class="grid grid-cols-2 gap-x-4 text-right shrink-0">
        <dt class="stat-label">{{ t('position') }}</dt>
        <dt class="stat-label">{{ t('feedProfit') }}</dt>
        <dd class="stat-value text-foreground">{{ position.size }}</dd>
        <dd
          class="stat-value"
          :class="position.up ? 'text-emerald-400' : 'text-rose-400'"
          :title="position.title || undefined"
        >
          {{ position.profit }}
          <span v-if="position.pct" class="text-xs font-medium">{{ position.pct }}</span>
        </dd>
      </dl>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Star } from 'lucide-vue-next';
import { calculateUnrealizedPnl } from '@goton/math-sdk';
import type { FeedCalloutItem } from '@goton/shared-types';
import { useI18n } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import { formatCompactUsd, formatMarketCap } from '@/lib/utils';
import { calloutNetwork } from '@/composables/useFeed';
import { useTokenStore } from '@/composables/useTokenStore';

/** A callout's token: the caller's position and profit since the call, and its market cap; it opens the coin. */
const props = defineProps<{
  call: FeedCalloutItem;
  pinned: boolean;
}>();

const emit = defineEmits<{
  (e: 'navigateToToken', address: string): void;
  (e: 'togglePin', address: string): void;
}>();

const { t } = useI18n();
const { getTokenNetwork } = useTokenStore();
const chain = computed(() => calloutNetwork(props.call, getTokenNetwork));

const signed = (v: number, text: string) => `${v >= 0 ? '+' : '-'}${text}`;

const position = computed(() => {
  const c = props.call;
  const entry = c.priceAtPost ?? 0;
  const now = c.tokenPriceUsd ?? 0;
  const size = c.positionUsd && c.positionUsd > 0 ? c.positionUsd : 0;
  if (entry > 0 && now > 0) {
    const { pnlPct, pnlUsd } = calculateUnrealizedPnl(entry, now, size || undefined);
    return {
      size: size ? formatCompactUsd(size) : '—',
      profit: pnlUsd !== null ? signed(pnlUsd, formatCompactUsd(Math.abs(pnlUsd))) : '—',
      pct: `${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(1)}%`,
      up: pnlPct >= 0,
      title: `Entry $${entry.toPrecision(4)} → now $${now.toPrecision(4)}`,
    };
  }
  if (!size && c.profitUsd === undefined) return null;
  const profit = c.profitUsd ?? 0;
  return {
    size: size ? formatCompactUsd(size) : '—',
    profit: c.profitUsd === undefined ? '—' : signed(profit, formatCompactUsd(Math.abs(profit))),
    pct: '',
    up: profit >= 0,
    title: '',
  };
});
</script>

<style scoped>
.stat-label {
  font-size: 0.75rem;
  color: var(--muted-foreground);
}

.stat-value {
  font-size: 0.875rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
