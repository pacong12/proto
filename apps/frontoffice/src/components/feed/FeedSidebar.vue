<template>
  <aside class="space-y-4 text-sm">
    <!-- Quick Search Pill -->
    <div class="relative w-full">
      <Search
        class="w-3.5 h-3.5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2"
      />
      <input
        :value="searchQuery"
        type="text"
        placeholder="Search feed, cashtags..."
        class="w-full h-10 pl-9 pr-4 text-sm rounded-full bg-card border border-border focus:border-[#e7239f]/50 focus:ring-2 focus:ring-[#e7239f]/15 outline-none transition text-foreground placeholder:text-muted-foreground"
        @input="$emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- Hot Movers on Call Widget -->
    <div class="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="font-bold text-sm text-foreground flex items-center gap-1.5">
          <TrendingUp class="w-4 h-4 text-[#e7239f]" />
          Top Movers
        </h2>
        <span class="text-xs text-muted-foreground uppercase font-bold">24h</span>
      </div>

      <Empty
        v-if="hotTokens.length === 0"
        title="No movers yet"
        description="No token on this chain traded in the last 24h."
        class="py-6 border-none bg-muted/20"
      >
        <template #icon>
          <TrendingUp class="w-5 h-5 text-muted-foreground" />
        </template>
      </Empty>
      <div v-else class="space-y-2">
        <div
          v-for="(tItem, idx) in hotTokens"
          :key="tItem.token.address"
          class="mover group flex items-center justify-between hover:bg-muted/50 p-2 rounded-xl transition cursor-pointer"
          @click="$emit('selectToken', tItem.token.address)"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="text-xs font-bold w-4 text-center tabular-nums" :class="rankColor(idx)">
              {{ idx + 1 }}
            </span>
            <div class="relative shrink-0">
              <OptimizedImage
                :src="tItem.token.logo"
                :alt="tItem.token.name"
                :fallback-text="tItem.token.symbol"
                :width="30"
                :height="30"
                class="rounded-lg shrink-0 ring-1 ring-border transition-transform duration-300 group-hover:scale-110"
              />
              <img
                :src="getChainIcon(tItem.token)"
                :alt="getChainName(tItem.token)"
                :title="getChainName(tItem.token)"
                class="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-card bg-card object-contain shadow-xs"
              />
            </div>
            <div class="min-w-0">
              <span class="font-black text-foreground text-xs block">
                ${{ tItem.token.symbol }}
              </span>
              <span class="text-xs text-muted-foreground truncate block font-sans">
                {{ tItem.token.name }}
              </span>
            </div>
          </div>

          <div class="text-right shrink-0">
            <span class="font-bold text-foreground block text-xs">
              {{ formatMarketCap(tItem.marketData?.marketCapUsd) }}
            </span>
            <span
              class="inline-block mt-0.5 rounded-full px-1.5 text-[11px] font-bold tabular-nums"
              :class="
                (tItem.marketData?.priceChange24h ?? 0) >= 0
                  ? 'bg-emerald-500/12 text-emerald-500'
                  : 'bg-rose-500/12 text-rose-500'
              "
            >
              {{ (tItem.marketData?.priceChange24h ?? 0) >= 0 ? '+' : ''
              }}{{ (tItem.marketData?.priceChange24h ?? 0).toFixed(1) }}%
            </span>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { Search, TrendingUp } from 'lucide-vue-next';
import { Empty } from '@/components/ui/empty';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import {
  getTokenChainIcon as getChainIcon,
  getTokenChainName as getChainName,
  formatMarketCap,
} from '@/lib/utils';
import type { LaunchedTokenEntity, TokenMarketData } from '@goton/shared-types';

interface TokenItem {
  token: LaunchedTokenEntity;
  marketData?: TokenMarketData | null;
}

interface Props {
  searchQuery: string;
  hotTokens: TokenItem[];
}

defineProps<Props>();

/** Gold, silver and bronze for the top three. */
function rankColor(idx: number): string {
  return ['text-amber-500', 'text-slate-400', 'text-orange-500'][idx] ?? 'text-muted-foreground';
}

defineEmits<{
  (e: 'update:searchQuery', val: string): void;
  (e: 'selectToken', address: string): void;
}>();
</script>
