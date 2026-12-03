<script setup lang="ts">
/**
 * A running strip of the network's biggest coins: logo, symbol, market cap and 24h change.
 * It scrolls on a CSS animation (cheap, off the main thread), pauses under the pointer or
 * keyboard focus so a coin can be picked, and stands still under prefers-reduced-motion.
 */
import { computed } from 'vue';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import { formatMarketCap } from '@/lib/utils';
import type { LaunchedTokenEntity, TokenMarketData } from '@goton/shared-types';

interface TokenItem {
  token: LaunchedTokenEntity;
  marketData?: TokenMarketData | null;
}

const props = defineProps<{ tokens: TokenItem[] }>();
defineEmits<{ (e: 'selectToken', address: string): void }>();

const items = computed(() =>
  [...props.tokens]
    .sort((a, b) => (b.marketData?.marketCapUsd ?? 0) - (a.marketData?.marketCapUsd ?? 0))
    .slice(0, 16),
);

/** Seconds per loop, so the speed stays the same whatever the number of coins. */
const duration = computed(() => `${Math.max(20, items.value.length * 4)}s`);
</script>

<template>
  <div
    v-if="items.length >= 4"
    class="ticker relative overflow-hidden rounded-2xl border border-border bg-card/60"
    aria-label="Top coins by market cap"
  >
    <div class="ticker-track flex w-max" :style="{ animationDuration: duration }">
      <!-- The list twice, so the loop has no seam; the copy is hidden from assistive tech. -->
      <ul
        v-for="copy in 2"
        :key="copy"
        class="flex shrink-0 items-center"
        :aria-hidden="copy === 2 ? 'true' : undefined"
      >
        <li v-for="item in items" :key="item.token.address">
          <button
            type="button"
            class="flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap hover:bg-muted/60 transition-colors cursor-pointer"
            :tabindex="copy === 2 ? -1 : 0"
            @click="$emit('selectToken', item.token.address)"
          >
            <OptimizedImage
              :src="item.token.logo"
              :alt="item.token.name"
              :fallback-text="item.token.symbol"
              :width="20"
              :height="20"
              class="rounded-md object-cover"
            />
            <span class="font-semibold text-foreground">{{ item.token.symbol }}</span>
            <span class="text-muted-foreground tabular-nums">
              {{ formatMarketCap(item.marketData?.marketCapUsd) }}
            </span>
            <span
              class="tabular-nums font-medium"
              :class="
                (item.marketData?.priceChange24h ?? 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'
              "
            >
              {{ (item.marketData?.priceChange24h ?? 0) >= 0 ? '+' : ''
              }}{{ (item.marketData?.priceChange24h ?? 0).toFixed(1) }}%
            </span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.ticker {
  mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
}
.ticker-track {
  animation: ticker-scroll linear infinite;
}
.ticker:hover .ticker-track,
.ticker:focus-within .ticker-track {
  animation-play-state: paused;
}
@keyframes ticker-scroll {
  to {
    transform: translateX(-50%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ticker-track {
    animation: none;
  }
  .ticker {
    overflow-x: auto;
  }
}
</style>
