<template>
  <div class="max-w-7xl mx-auto space-y-8">
    <!-- Title and the one action this page leads to -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-display font-extrabold tracking-tight text-foreground">
          {{ t('memestock') }}
        </h1>
        <p class="text-sm text-muted-foreground mt-1 leading-relaxed">
          {{ t('memestockSubtitle') }}
        </p>
      </div>
      <motion.div
        class="self-end sm:self-auto"
        :while-hover="{ scale: 1.03 }"
        :while-press="{ scale: 0.97 }"
      >
        <Button
          variant="default"
          size="default"
          class="h-10 px-4 gap-1.5 font-semibold text-sm rounded-full cursor-pointer shrink-0"
          @click="$emit('selectTab', 'create')"
        >
          <Plus class="w-4 h-4 stroke-[2.5]" />
          {{ t('createToken') }}
        </Button>
      </motion.div>
    </div>

    <!-- Filters and search, pinned under the navbar while the list scrolls. -->
    <section class="space-y-5">
      <div
        class="sticky top-16 z-30 -mx-4 px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-background/80 backdrop-blur-xl border-b border-border/60 text-sm"
      >
        <Tabs v-model="selectedSort" class="w-full min-w-0 md:w-auto md:flex-1">
          <TabsList
            class="overflow-x-auto no-scrollbar gap-1 w-auto justify-start border-0 rounded-none bg-transparent p-0 h-auto"
          >
            <TabsTrigger
              v-for="tab in memestockTabs"
              :key="tab.value"
              :value="tab.value"
              class="relative rounded-full px-3.5 py-1.5 text-muted-foreground hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-primary-foreground"
            >
              <motion.span
                v-if="selectedSort === tab.value"
                layout-id="memestock-tab-pill"
                class="absolute inset-0 rounded-full bg-primary"
                :transition="{ type: 'spring', stiffness: 500, damping: 38 }"
              />
              <span class="relative">{{ tab.label }}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div class="relative w-full md:w-64 shrink-0">
          <Search class="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-2.5" />
          <Input
            v-model="searchQuery"
            type="text"
            placeholder="Search name or address..."
            class="h-9 pl-8 pr-3 text-sm bg-card border-border rounded-full text-foreground focus-visible:ring-ring"
          />
        </div>
      </div>

      <!-- Loading: only before the first answer; later refreshes happen in place. -->
      <div v-if="loading && items.length === 0" class="space-y-2" aria-hidden="true">
        <Skeleton v-for="n in 8" :key="n" class="h-[68px] rounded-xl" />
      </div>

      <!-- Error: a failed background refresh keeps the list on screen. -->
      <div
        v-else-if="apiError && items.length === 0"
        class="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-2xl p-4 flex items-center justify-between gap-3"
      >
        <div class="flex items-start gap-3">
          <AlertCircle class="w-5 h-5 shrink-0 mt-0.5" />
          <span>{{ apiError }}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          class="h-7 text-xs font-semibold cursor-pointer shrink-0"
          @click="fetchTokens"
        >
          Retry
        </Button>
      </div>

      <Empty
        v-else-if="filteredAndSortedItems.length === 0"
        :title="searchQuery ? 'No matching memestocks' : t('noMemesTitle')"
        :description="
          searchQuery ? `No tokens match '${searchQuery}'. Try another query.` : t('noMemesDesc')
        "
      >
        <template #action>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <Button
              v-if="!searchQuery"
              variant="default"
              size="default"
              class="font-bold gap-2 shadow-md cursor-pointer"
              @click="$emit('selectTab', 'create')"
            >
              <Plus class="w-4 h-4" />
              {{ t('launchNow') }}
            </Button>
            <Button
              v-if="!searchQuery"
              variant="outline"
              size="default"
              class="cursor-pointer"
              @click="router.push('/launchpad')"
            >
              {{ t('browseAllCoins') }}
            </Button>
            <Button
              v-else
              variant="outline"
              size="sm"
              class="cursor-pointer"
              @click="searchQuery = ''"
            >
              Clear search
            </Button>
          </div>
        </template>
      </Empty>

      <!-- The feed as a table: the signals the ranking uses get their own columns. -->
      <div v-else class="rounded-2xl border border-border bg-card overflow-hidden">
        <div class="overflow-x-auto">
          <Table bare class="text-sm min-w-[980px]">
            <TableHeader>
              <TableRow
                class="border-b border-border hover:bg-transparent [&_th]:whitespace-nowrap [&_th]:h-auto [&_th]:py-3 [&_th]:text-[11px] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-muted-foreground [&_th]:bg-transparent"
              >
                <TableHead class="pl-4 pr-1 w-10 text-left">#</TableHead>
                <TableHead class="pl-2 pr-3 sticky left-0 z-20 !bg-card text-left">
                  {{ t('tokenCol') }}
                </TableHead>
                <TableHead class="px-3 text-right">{{ t('marketCapCol') }}</TableHead>
                <TableHead class="px-3 text-right">{{ t('change24hCol') }}</TableHead>
                <TableHead
                  class="px-3 text-left"
                  title="Share of buys among trades in the last hour"
                >
                  Buy pressure 1h
                </TableHead>
                <TableHead
                  class="px-3 text-right"
                  title="Distinct traders, last hour / last 24 hours"
                >
                  Traders 1h / 24h
                </TableHead>
                <TableHead class="px-3 text-right" :title="t('creatorHoldsHint')">
                  {{ t('creatorHolds') }}
                </TableHead>
                <TableHead class="px-3 text-right hidden md:table-cell">
                  {{ t('volume24hCol') }}
                </TableHead>
                <TableHead class="px-3 text-left hidden lg:table-cell">Status</TableHead>
                <TableHead class="pr-4 pl-1 w-24 hidden xl:table-cell"
                  ><span class="sr-only">Trade</span></TableHead
                >
              </TableRow>
            </TableHeader>

            <TableBody>
              <TableRow
                v-for="(item, i) in paginatedItems"
                :key="item.token.address"
                class="row group relative border-b border-border/50 bg-card hover:bg-muted/40 transition-colors cursor-pointer"
                @click="$emit('selectToken', item.token.address)"
              >
                <!-- Momentum rank across pages; medal colours for the top three -->
                <TableCell class="pl-4 pr-1 py-3.5 tabular-nums text-xs font-bold">
                  <span :class="rankTextClass(rankOf(i))">{{ rankOf(i) }}</span>
                </TableCell>

                <!-- Coin: pin, logo with chain, name and ticker; creator, age, tax and the split below -->
                <TableCell
                  class="py-3.5 pl-2 pr-3 sticky left-0 z-10 bg-card group-hover:bg-muted/40 transition-colors w-[22rem] max-w-[22rem]"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      class="w-6 h-6 -ml-1 -mr-1 inline-flex items-center justify-center rounded-md cursor-pointer select-none shrink-0 transition-[color,transform] hover:scale-110"
                      :class="
                        isPinned(item.token.address)
                          ? 'text-amber-400'
                          : 'text-muted-foreground/30 hover:text-amber-400'
                      "
                      :title="isPinned(item.token.address) ? 'Unpin coin' : 'Pin to Watchlist'"
                      :aria-label="isPinned(item.token.address) ? 'Unpin coin' : 'Pin to Watchlist'"
                      @click.stop="togglePin(item.token.address)"
                    >
                      <Star
                        class="w-3.5 h-3.5"
                        :class="isPinned(item.token.address) ? 'fill-amber-400' : ''"
                      />
                    </button>

                    <div class="relative shrink-0">
                      <OptimizedImage
                        :src="item.token.logo"
                        :alt="item.token.name"
                        :fallback-text="item.token.symbol"
                        :width="42"
                        :height="42"
                        class="rounded-2xl object-cover shrink-0 ring-1 ring-border transition-transform duration-300 group-hover:scale-105"
                      />
                      <img
                        :src="getChainIcon(tokenStore.getTokenNetwork(item.token))"
                        :alt="tokenStore.getTokenNetwork(item.token).name"
                        :title="tokenStore.getTokenNetwork(item.token).name"
                        class="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-card bg-card object-contain"
                      />
                    </div>

                    <div class="min-w-0 flex-1">
                      <div class="flex items-baseline gap-1.5 min-w-0">
                        <span class="font-semibold text-[15px] text-foreground truncate min-w-0">
                          {{ item.token.name }}
                        </span>
                        <span
                          class="text-[11px] font-medium text-muted-foreground shrink-0 rounded-md bg-muted px-1.5 py-px"
                          >{{ item.token.symbol }}</span
                        >
                      </div>
                      <div
                        class="flex items-center gap-1.5 mt-1 min-w-0 text-xs text-muted-foreground"
                      >
                        <button
                          v-if="item.token.deployer"
                          type="button"
                          class="truncate min-w-0 cursor-pointer hover:text-foreground transition-colors"
                          :title="`View profile: ${getUserIdentity(item.token.deployer).displayName}`"
                          @click.stop="navigateToDeployer(item.token.deployer)"
                        >
                          {{ getUserIdentity(item.token.deployer).displayName }}
                        </button>
                        <span class="shrink-0 whitespace-nowrap">{{
                          formatRelativeTime(item.token.createdAt)
                        }}</span>
                        <TaxTooltip
                          :buy-tax-bps="item.token.taxConfig?.buyTaxBps"
                          :sell-tax-bps="item.token.taxConfig?.sellTaxBps"
                          custom-class="text-xs shrink-0"
                        />
                        <span
                          v-if="(item.token.taxConfig?.revenueSplit?.holders ?? 0) > 0"
                          class="text-sky-500 shrink-0 whitespace-nowrap"
                        >
                          {{ item.token.taxConfig?.revenueSplit?.holders }}% Divs
                        </span>
                      </div>
                    </div>
                  </div>
                </TableCell>

                <TableCell class="py-3.5 px-3 text-right font-bold text-foreground tabular-nums">
                  <AnimatedNumber
                    :value="item.marketData.marketCapUsd"
                    :format="formatCompactUsd"
                  />
                </TableCell>

                <TableCell class="py-3.5 px-3 text-right">
                  <span
                    class="inline-flex min-w-[4.5rem] justify-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
                    :class="changePillClass(item.marketData.priceChange24h)"
                  >
                    {{ formatChange(item.marketData.priceChange24h) }}
                  </span>
                </TableCell>

                <!-- Buy pressure: the green share of the last hour's trades against red -->
                <TableCell class="py-3.5 px-3">
                  <div v-if="item.signals.buyPressure1h !== null" class="w-32 space-y-1.5">
                    <div class="flex justify-between text-[11px] tabular-nums">
                      <span class="text-emerald-500 font-semibold"
                        >{{ Math.round(item.signals.buyPressure1h * 100) }}% buy</span
                      >
                      <span class="text-rose-500"
                        >{{ 100 - Math.round(item.signals.buyPressure1h * 100) }}%</span
                      >
                    </div>
                    <div class="flex h-1.5 overflow-hidden rounded-full bg-rose-500/80">
                      <div
                        class="pressure-fill h-full bg-emerald-500"
                        :style="{ width: `${item.signals.buyPressure1h * 100}%` }"
                      />
                    </div>
                  </div>
                  <span v-else class="text-xs text-muted-foreground">No trades</span>
                </TableCell>

                <TableCell class="py-3.5 px-3 text-right tabular-nums">
                  <span class="font-semibold text-foreground">{{ item.signals.traders1h }}</span>
                  <span class="text-muted-foreground"> / {{ item.signals.traders24h }}</span>
                </TableCell>

                <TableCell class="py-3.5 px-3 text-right tabular-nums">
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                  >
                    <Crown class="w-3 h-3" />
                    {{ formatPct(item.signals.creatorHoldsPct) }}
                  </span>
                </TableCell>

                <TableCell
                  class="py-3.5 px-3 text-right text-muted-foreground tabular-nums hidden md:table-cell"
                >
                  {{
                    (item.marketData.volume24hUsd || 0) > 0
                      ? formatCompactUsd(item.marketData.volume24hUsd)
                      : '—'
                  }}
                </TableCell>

                <!-- Status: curve progress for bonding-curve coins, otherwise live in the pool -->
                <TableCell class="py-3.5 px-3 hidden lg:table-cell">
                  <div
                    v-if="item.token.version === 'v2' && !item.marketData.isGraduated"
                    class="w-28 space-y-1.5"
                    :title="`Graduation at ${graduationTargetDisplay}`"
                  >
                    <div class="flex justify-between text-[11px] tabular-nums">
                      <span class="text-muted-foreground">{{ t('onCurve') }}</span>
                      <span class="font-semibold text-foreground"
                        >{{ (item.marketData.graduationProgress * 100).toFixed(1) }}%</span
                      >
                    </div>
                    <div class="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        class="curve-fill h-full rounded-full"
                        :style="{
                          width: `${Math.max(Math.min(item.marketData.graduationProgress * 100, 100), 2)}%`,
                        }"
                      />
                    </div>
                  </div>
                  <span
                    v-else
                    class="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap"
                  >
                    <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {{ item.marketData.isGraduated ? t('graduated') : t('livePool') }}
                  </span>
                </TableCell>

                <!-- Trade: slides in on hover (the whole row opens the coin too) -->
                <TableCell class="pr-4 pl-1 py-3.5 text-right hidden xl:table-cell">
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-3 py-1 text-xs font-semibold opacity-0 translate-x-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
                    aria-hidden="true"
                  >
                    Trade
                    <ArrowUpRight class="w-3.5 h-3.5" />
                  </span>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <div
          v-if="filteredAndSortedItems.length > pageSize"
          class="flex justify-center py-4 border-t border-border/60"
        >
          <Pagination
            :total="filteredAndSortedItems.length"
            :items-per-page="pageSize"
            :page="currentPage"
            @update:page="currentPage = $event"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { profilePath } from '@/composables/useProfiles';
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { motion } from 'motion-v';
import { AlertCircle, ArrowUpRight, Crown, Plus, Search, Star } from 'lucide-vue-next';
import { useAutoRefresh } from '@/composables/useAutoRefresh';
import { apiFetch } from '@/lib/api-client';
import { useI18n } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Empty } from '@/components/ui/empty';
import { Pagination } from '@/components/ui/pagination';
import TaxTooltip from '@/components/ui/TaxTooltip.vue';
import AnimatedNumber from '@/components/ui/AnimatedNumber.vue';
import type { LaunchedTokenEntity, TokenMarketData } from '@goton/shared-types';
import { formatCompactUsd, formatRelativeTime, getChainIcon } from '@/lib/utils';
import { getUserIdentity } from '@/lib/username';
import { useWallet } from '@/composables/useWallet';
import { useTokenStore } from '@/composables/useTokenStore';
import { usePinnedTokens } from '@/composables/usePinnedTokens';

defineEmits<{
  (e: 'selectToken', address: string): void;
  (e: 'selectTab', tab: string): void;
}>();

const { t } = useI18n();
const { activeNetwork } = useWallet();
const tokenStore = useTokenStore();

const router = useRouter();
const { isPinned, togglePin, pinnedTokens } = usePinnedTokens();

function formatPct(pct: number): string {
  if (pct <= 0) return '0%';
  if (pct < 0.01) return '<0.01%';
  return `${pct < 1 ? pct.toFixed(2) : pct.toFixed(1)}%`;
}

function formatChange(pct: number | null | undefined): string {
  const v = pct ?? 0;
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
}
function changePillClass(pct: number | null | undefined): string {
  const v = pct ?? 0;
  if (v === 0) return 'bg-muted text-muted-foreground';
  return v > 0 ? 'bg-emerald-500/12 text-emerald-500' : 'bg-rose-500/12 text-rose-500';
}

/** Rank in the current order, across pages. */
function rankOf(index: number): number {
  return (currentPage.value - 1) * pageSize + index + 1;
}
function rankTextClass(rank: number): string {
  if (rank === 1) return 'text-amber-500';
  if (rank === 2) return 'text-slate-400';
  if (rank === 3) return 'text-orange-500';
  return 'text-muted-foreground';
}

function navigateToDeployer(deployerAddress: string) {
  if (!deployerAddress) return;
  router.push(profilePath(deployerAddress));
}

const memestockTabs = computed(() => [
  { label: t('memestockMomentum'), value: 'Trending' },
  { label: 'New', value: 'Newest' },
  { label: 'Dividends', value: 'Dividends' },
  { label: 'Top Gainers', value: 'Top Gainers' },
  { label: 'High Vol', value: 'Highest Volume' },
  { label: `Pinned (${pinnedTokens.value.size})`, value: 'Pinned' },
]);

const selectedSort = ref('Trending');
const searchQuery = ref('');
const loading = ref(true);
const apiError = ref<string | null>(null);
interface MemestockSignals {
  creatorHoldsPct: number;
  traders1h: number;
  traders24h: number;
  buyPressure1h: number | null;
  score: number;
}
// Server-curated (GET /api/memestock): a written thesis and a creator who still holds a bought
// position, already ranked by momentum.
const items = ref<
  Array<{ token: LaunchedTokenEntity; marketData: TokenMarketData; signals: MemestockSignals }>
>([]);

const currentPage = ref(1);
const pageSize = 9;

watch([selectedSort, searchQuery], () => {
  currentPage.value = 1;
});

const graduationTargetDisplay = computed(() => {
  const thresholdWei = activeNetwork.value.launchConfig.graduationThresholdWei;
  const val = Number(thresholdWei) / 10 ** 18;
  const symbol = activeNetwork.value.nativeCurrency.symbol;
  if (val >= 1000) {
    return `${(val / 1000).toFixed(0)}K ${symbol}`;
  }
  return `${val.toFixed(1)} ${symbol}`;
});

// Filter items by active network dynamically
const networkTokens = computed(() => {
  return items.value.filter((item) => {
    return tokenStore.isTokenOnActiveNetwork(item.token);
  });
});

const filteredAndSortedItems = computed(() => {
  let list = networkTokens.value;

  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (item) =>
        item.token.name.toLowerCase().includes(q) ||
        item.token.symbol.toLowerCase().includes(q) ||
        item.token.address.toLowerCase().includes(q),
    );
  }

  if (selectedSort.value === 'Pinned') {
    return [...list].filter((item) => isPinned(item.token.address));
  }
  if (selectedSort.value === 'Newest') {
    return [...list].sort((a, b) => b.token.createdAt - a.token.createdAt);
  }
  if (selectedSort.value === 'Dividends') {
    return [...list]
      .filter((item) => (item.token.taxConfig?.revenueSplit?.holders ?? 0) > 0)
      .sort((a, b) => (b.marketData.marketCapUsd ?? 0) - (a.marketData.marketCapUsd ?? 0));
  }
  if (selectedSort.value === 'Top Gainers') {
    return [...list].sort(
      (a, b) => (b.marketData.priceChange24h ?? 0) - (a.marketData.priceChange24h ?? 0),
    );
  }
  if (selectedSort.value === 'Highest Volume') {
    return [...list].sort(
      (a, b) => (b.marketData.volume24hUsd || 0) - (a.marketData.volume24hUsd || 0),
    );
  }
  // Default: momentum, as ranked by the server
  return list;
});

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return filteredAndSortedItems.value.slice(start, start + pageSize);
});

let fetchRequestId = 0;

async function fetchTokens() {
  const requestId = ++fetchRequestId;
  loading.value = true;
  apiError.value = null;
  try {
    const envelope = await apiFetch<{
      success: boolean;
      data: Array<{
        token: LaunchedTokenEntity;
        marketData: TokenMarketData;
        signals: MemestockSignals;
      }>;
      error?: { message?: string };
    }>(`/api/memestock?chainId=${activeNetwork.value.chainId}`);
    if (requestId !== fetchRequestId) return;
    if (envelope.success && Array.isArray(envelope.data)) {
      items.value = envelope.data;
    } else {
      apiError.value = envelope.error?.message || 'Unable to fetch memestock feed';
    }
  } catch (err) {
    if (requestId !== fetchRequestId) return;
    apiError.value = (err as Error).message || 'Network error fetching memestocks';
  } finally {
    if (requestId === fetchRequestId) loading.value = false;
  }
}

watch(
  () => activeNetwork.value.chainId,
  () => {
    currentPage.value = 1;
    items.value = [];
    fetchTokens();
  },
);

onMounted(() => {
  fetchTokens();
});

// Live: prices, holders and the ranking move with every trade.
useAutoRefresh(fetchTokens, 15_000);
</script>

<style scoped>
/* A brand accent slides in on the left edge of the hovered row */
.row > td:first-child {
  position: relative;
}
.row > td:first-child::before {
  content: '';
  position: absolute;
  left: 0;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: #e7239f;
  transform: scaleY(0);
  transition: transform 0.2s ease;
}
.row:hover > td:first-child::before {
  transform: scaleY(1);
}
.curve-fill {
  background: linear-gradient(90deg, #e7239f, #b05cff);
  box-shadow: 0 0 10px rgba(231, 35, 159, 0.45);
  transition: width 0.4s ease;
}
.pressure-fill {
  transition: width 0.5s ease;
}
</style>
