<template>
  <div class="max-w-7xl mx-auto space-y-10">
    <!-- 1. What this page is, and the one action it leads to, over a calm liquid panel. -->
    <section
      ref="heroRef"
      class="relative isolate overflow-hidden rounded-[1.75rem] border border-border/60 px-6 py-8 sm:px-10 sm:py-11"
    >
      <LiquidCanvas class="-z-10" :intensity="1" />
      <div
        class="absolute inset-0 -z-10 bg-gradient-to-r from-background/75 via-background/30 to-transparent"
      />
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <!-- Parallax: as the header scrolls away the copy drifts slower than the page and the coin faster. -->
        <motion.div class="space-y-6 max-w-3xl" :style="{ y: copyY, opacity: copyOpacity }">
          <motion.div v-bind="heroRise(0)" class="space-y-3">
            <h1
              class="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.04em] leading-[1.02] text-foreground"
            >
              Find the next runner<br class="hidden sm:block" />
              on <span class="brand-gradient-text">{{ activeNetwork.name }}</span
              >.
            </h1>
            <p class="max-w-xl text-sm sm:text-base text-muted-foreground leading-relaxed">
              {{
                isInPoolNetwork
                  ? `Every coin trades from block one in a locked Uniswap v4 pool. Back the ones you believe in; every swap shares its fees in ${activeNetwork.nativeCurrency.symbol}.`
                  : `Catch coins on their bonding curve before they graduate into a locked Uniswap v4 pool. Every swap shares its fees in ${activeNetwork.nativeCurrency.symbol}.`
              }}
            </p>
          </motion.div>

          <!-- Live figures as tiles, so the numbers read at a glance -->
          <motion.dl v-bind="heroRise(1)" class="flex flex-wrap gap-3">
            <div class="hero-stat">
              <dt>24h volume</dt>
              <dd><AnimatedNumber :value="totalVolume24hUsd" :format="formatWholeUsd" /></dd>
            </div>
            <div class="hero-stat">
              <dt>Coins live</dt>
              <dd><AnimatedNumber :value="totalTokensCount" :format="formatCount" /></dd>
            </div>
            <!-- The navbar already names the network on phones -->
            <div class="hero-stat hidden sm:block">
              <dt>Network</dt>
              <dd class="flex items-center gap-2">
                <img :src="getChainIcon(activeNetwork)" alt="" class="w-5 h-5 rounded-full" />
                {{ activeNetwork.name }}
              </dd>
            </div>
          </motion.dl>

          <motion.div v-bind="heroRise(2)" class="flex flex-wrap items-center gap-3">
            <motion.div :while-hover="{ scale: 1.03 }" :while-press="{ scale: 0.97 }">
              <Button
                size="default"
                variant="default"
                class="h-11 pl-5 pr-2 text-sm font-semibold gap-2.5 rounded-full cursor-pointer"
                @click="$emit('selectTab', 'create')"
              >
                <Plus class="w-4 h-4 stroke-[2.5]" />
                <span>{{ t('createToken') }}</span>
                <span
                  class="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary-foreground text-primary"
                >
                  <ArrowRight class="w-3.5 h-3.5" />
                </span>
              </Button>
            </motion.div>
            <span class="text-xs text-muted-foreground">
              Liquidity locks itself. No one can pull it.
            </span>
          </motion.div>
        </motion.div>
        <!-- The goton coin and the active network's coin, drifting apart as the header scrolls away -->
        <div class="relative hidden md:block shrink-0 w-[300px] h-[230px]" aria-hidden="true">
          <motion.div class="absolute right-2 top-0" :style="{ y: coinY }">
            <GotonCoin :size="150" :depth="0.8" :rest-x="14" :rest-y="-22" />
          </motion.div>
          <motion.div class="absolute left-0 bottom-0" :style="{ y: netCoinY }">
            <GotonCoin
              :key="activeNetwork.chainId"
              :src="getChainIcon(activeNetwork)"
              :logo-scale="0.6"
              round
              :size="104"
              :depth="0.55"
              :rest-x="22"
              :rest-y="18"
              :phase="1.6"
            />
          </motion.div>
        </div>
      </div>
    </section>

    <!-- Running strip of the biggest coins on this network -->
    <ExploreTicker :tokens="networkTokens" @select-token="$emit('selectToken', $event)" />

    <!-- 2. The latest launches. Shown while loading too (skeleton), so the list does not jump. -->
    <section v-if="latestLaunches.length > 0 || loading" class="space-y-3">
      <div class="flex items-end justify-between gap-3">
        <h2 class="flex items-center gap-2.5 text-lg font-bold text-foreground tracking-tight">
          <span class="relative flex h-2 w-2" aria-hidden="true">
            <!-- Still by default; pulses only for a few seconds when a new coin arrives. -->
            <span
              v-if="newLaunchPulse"
              class="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-70 animate-ping"
            />
            <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Just launched
        </h2>
        <button
          type="button"
          class="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          @click="showAllNew"
        >
          See all
          <ArrowRight class="w-3.5 h-3.5" />
        </button>
      </div>
      <div
        v-if="latestLaunches.length === 0"
        class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        aria-hidden="true"
      >
        <Skeleton v-for="n in 4" :key="n" class="h-[70px] rounded-2xl" />
      </div>
      <ExploreFeaturedMovers
        v-else
        :latest-launches="latestLaunches"
        :is-pinned="isPinned"
        @select-token="$emit('selectToken', $event)"
        @toggle-pin="togglePin"
      />
    </section>

    <!-- 3. Every coin: filter tabs, search and view in one bar, then the list. -->
    <section ref="listRef" class="space-y-4 scroll-mt-20">
      <div
        class="sticky top-16 z-30 -mx-4 px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-background/80 backdrop-blur-xl border-b border-border/60 text-sm"
      >
        <Tabs v-model="activeMarketTab" class="w-full min-w-0 md:w-auto md:flex-1">
          <TabsList
            class="overflow-x-auto no-scrollbar gap-1 w-auto justify-start border-0 rounded-none bg-transparent p-0 h-auto"
          >
            <TabsTrigger
              v-for="tab in marketTabs"
              :key="tab.value"
              :value="tab.value"
              class="relative rounded-full px-3.5 py-1.5 text-muted-foreground hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-primary-foreground"
            >
              <!-- One pill shared by every tab: it slides to the active one. -->
              <motion.span
                v-if="activeMarketTab === tab.value"
                layout-id="explore-tab-pill"
                class="absolute inset-0 rounded-full bg-primary"
                :transition="{ type: 'spring', stiffness: 500, damping: 38 }"
              />
              <span class="relative">{{ tab.label }}</span>
            </TabsTrigger>
          </TabsList>
          <!-- The token list below is the visible panel; these keep aria-controls valid. -->
          <TabsContent
            v-for="tab in marketTabs"
            :key="`panel-${tab.value}`"
            :value="tab.value"
            class="sr-only"
          >
            {{ tab.label }}
          </TabsContent>
        </Tabs>

        <div class="flex items-center gap-2 shrink-0">
          <div class="relative flex-1 md:w-60 md:flex-none">
            <Search class="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-2.5" />
            <Input
              v-model="searchQuery"
              type="text"
              placeholder="Search coins / address..."
              class="h-9 pl-8 pr-3 text-sm bg-card border-border rounded-full text-foreground focus-visible:ring-ring"
            />
          </div>
          <div
            class="inline-flex items-center p-0.5 rounded-full border border-border bg-card shrink-0"
            role="group"
            aria-label="View"
          >
            <button
              v-for="opt in viewOptions"
              :key="opt.mode"
              type="button"
              class="relative h-8 w-8 inline-flex items-center justify-center rounded-full transition-colors cursor-pointer"
              :class="
                viewMode === opt.mode
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              "
              :title="opt.label"
              :aria-label="opt.label"
              :aria-pressed="viewMode === opt.mode"
              @click="viewMode = opt.mode"
            >
              <motion.span
                v-if="viewMode === opt.mode"
                layout-id="explore-view-pill"
                class="absolute inset-0 rounded-full bg-muted"
                :transition="{ type: 'spring', stiffness: 500, damping: 38 }"
              />
              <component :is="opt.icon" class="relative w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <!-- Error Banner -->
      <div
        v-if="apiError"
        class="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive flex items-center gap-2"
      >
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span>{{ apiError }}</span>
      </div>

      <!-- Loading: rows the size of the list, so nothing jumps when the coins arrive. -->
      <div v-if="loading && allTokens.length === 0" class="space-y-2" role="status">
        <span class="sr-only">Loading coins on {{ activeNetwork.name }}</span>
        <Skeleton v-for="n in 8" :key="n" class="h-16 rounded-xl" aria-hidden="true" />
      </div>

      <!-- ============================================================
           4A. SHADCN UI TABLE VIEW
           ============================================================ -->
      <ExploreTable
        v-else-if="viewMode === 'table' && filteredTokens.length > 0"
        class="rounded-2xl border border-border bg-card overflow-hidden pb-1"
        :paginated-tokens="paginatedTokens"
        :total-items="filteredTokens.length"
        :current-page="currentPage"
        :page-size="pageSize"
        :currency-symbol="currencySymbol"
        :is-pinned="isPinned"
        @select-token="$emit('selectToken', $event)"
        @toggle-pin="togglePin"
        @update:current-page="currentPage = $event"
      />

      <!-- ============================================================
           4B. CARD GRID VIEW MODE
           ============================================================ -->
      <ExploreGrid
        v-else-if="viewMode === 'grid' && filteredTokens.length > 0"
        :paginated-tokens="paginatedTokens"
        :total-items="filteredTokens.length"
        :current-page="currentPage"
        :page-size="pageSize"
        :is-pinned="isPinned"
        @select-token="$emit('selectToken', $event)"
        @toggle-pin="togglePin"
        @update:current-page="currentPage = $event"
      />

      <!-- Empty State -->
      <Empty
        v-else-if="filteredTokens.length === 0"
        :title="emptyState.title"
        :description="emptyState.description"
        class="border border-border rounded-2xl p-12 bg-card text-center"
      >
        <template v-if="emptyState.action" #action>
          <Button
            v-if="emptyState.action === 'clear'"
            size="default"
            variant="outline"
            class="h-9 px-4 text-sm font-semibold rounded-xl cursor-pointer"
            @click="searchQuery = ''"
          >
            Clear search
          </Button>
          <Button
            v-else
            size="default"
            class="h-9 px-4 text-sm font-semibold gap-1.5 rounded-xl cursor-pointer"
            @click="$emit('selectTab', 'create')"
          >
            <Plus class="w-4 h-4 stroke-[2.5]" />
            {{ t('createToken') }}
          </Button>
        </template>
      </Empty>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useAutoRefresh } from '@/composables/useAutoRefresh';
import { useLaunchStream } from '@/composables/useLaunchStream';
import { Plus, AlertCircle, ArrowRight, Search, List, LayoutGrid } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Empty } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n';
import { useWallet } from '@/composables/useWallet';
import { useTokenStore } from '@/composables/useTokenStore';
import { usePinnedTokens } from '@/composables/usePinnedTokens';
import { ExploreFeaturedMovers, ExploreTable, ExploreGrid } from './explore';
import ExploreTicker from './explore/ExploreTicker.vue';
import GotonCoin from '@/components/fx/GotonCoin.vue';
import { hasCurve } from './explore/curve';
import { motion, useScroll, useTransform } from 'motion-v';
import AnimatedNumber from '@/components/ui/AnimatedNumber.vue';
import LiquidCanvas from '@/components/fx/LiquidCanvas.vue';
import { getLaunchModel } from '@goton/math-sdk';
import { getChainIcon } from '@/lib/utils';

const { t } = useI18n();
const { activeNetwork } = useWallet();

defineEmits<{
  (e: 'selectToken', address: string): void;
  (e: 'selectTab', tab: string): void;
}>();

const viewMode = ref<'table' | 'grid'>('table');
const viewOptions = [
  { mode: 'table', label: 'List', icon: List },
  { mode: 'grid', label: 'Grid', icon: LayoutGrid },
] as const;
const activeMarketTab = ref<
  'trending' | 'newest' | 'curve' | 'dividends' | 'top' | 'highvol' | 'gainers' | 'pinned'
>('trending');

// Watchlist Pin Feature — shared singleton composable (FE-02)
const { pinnedTokens, togglePin, isPinned } = usePinnedTokens();

const marketTabs = computed(() => [
  { label: 'Trending', value: 'trending' as const },
  { label: 'New', value: 'newest' as const },
  { label: 'Fair launch', value: 'curve' as const },
  { label: 'Dividends', value: 'dividends' as const },
  { label: 'Top', value: 'top' as const },
  { label: 'High vol', value: 'highvol' as const },
  { label: 'Movers', value: 'gainers' as const },
  { label: `Pinned (${pinnedTokens.value.size})`, value: 'pinned' as const },
]);

const currencySymbol = computed(() => activeNetwork.value.nativeCurrency.symbol);

const searchQuery = ref('');
const tokenStore = useTokenStore();
const allTokens = tokenStore.tokens;
const networkTokens = tokenStore.networkTokens;
const loading = tokenStore.loading;
const apiError = ref<string | null>(null);
const currentPage = ref(1);
const pageSize = 15;

// Top 4 Latest Launches
const latestLaunches = computed(() => {
  return [...networkTokens.value].sort((a, b) => b.token.createdAt - a.token.createdAt).slice(0, 4);
});

const totalTokensCount = computed(() => networkTokens.value.length);

// The list is polled, not pushed; flag the moment a poll brings in a newer launch.
const newLaunchPulse = ref(false);
let pulseTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => latestLaunches.value[0]?.token.address,
  (next, prev) => {
    if (!next || !prev || next === prev) return;
    newLaunchPulse.value = true;
    clearTimeout(pulseTimer);
    pulseTimer = setTimeout(() => (newLaunchPulse.value = false), 4000);
  },
);
const formatWholeUsd = (v: number) =>
  `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const formatCount = (v: number) => Math.round(v).toLocaleString();
const isInPoolNetwork = computed(
  () => getLaunchModel(activeNetwork.value.chainId) === 'v4-in-pool',
);

const heroRef = ref<HTMLElement | null>(null);
const listRef = ref<HTMLElement | null>(null);

/** "See all" next to the latest launches: the full list, newest first. */
function showAllNew(): void {
  activeMarketTab.value = 'newest';
  listRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const { scrollYProgress: heroProgress } = useScroll({
  target: heroRef,
  offset: ['start start', 'end start'],
});
const copyY = useTransform(heroProgress, [0, 1], [0, 60]);
const copyOpacity = useTransform(heroProgress, [0, 0.9], [1, 0.2]);
const coinY = useTransform(heroProgress, [0, 1], [0, -90]);
const netCoinY = useTransform(heroProgress, [0, 1], [0, -40]);

/** Header lines rise in on load, one after another. */
function heroRise(i: number) {
  return {
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { type: 'spring', stiffness: 120, damping: 20, delay: 0.08 * i },
  };
}
const totalVolume24hUsd = computed(() => {
  return networkTokens.value.reduce((acc, curr) => acc + (curr.marketData?.volume24hUsd || 0), 0);
});

// Main Filtered & Sorted Tokens
const filteredTokens = computed(() => {
  let list = [...networkTokens.value];

  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (item) =>
        item.token.name.toLowerCase().includes(q) ||
        item.token.symbol.toLowerCase().includes(q) ||
        item.token.address.toLowerCase().includes(q),
    );
  }

  if (activeMarketTab.value === 'pinned') {
    return list.filter((item) => isPinned(item.token.address));
  } else if (activeMarketTab.value === 'newest') {
    list.sort((a, b) => b.token.createdAt - a.token.createdAt);
  } else if (activeMarketTab.value === 'curve') {
    // Still on the curve, closest to graduating first.
    list = list.filter(hasCurve);
    list.sort(
      (a, b) => (b.marketData?.graduationProgress ?? 0) - (a.marketData?.graduationProgress ?? 0),
    );
  } else if (activeMarketTab.value === 'top') {
    list.sort((a, b) => (b.marketData?.marketCapUsd ?? 0) - (a.marketData?.marketCapUsd ?? 0));
  } else if (activeMarketTab.value === 'dividends') {
    list = list.filter((item) => (item.token.taxConfig?.revenueSplit?.holders ?? 0) > 0);
    list.sort((a, b) => (b.marketData?.marketCapUsd ?? 0) - (a.marketData?.marketCapUsd ?? 0));
  } else if (activeMarketTab.value === 'highvol') {
    list.sort((a, b) => (b.marketData?.volume24hUsd ?? 0) - (a.marketData?.volume24hUsd ?? 0));
  } else if (activeMarketTab.value === 'gainers') {
    list.sort((a, b) => (b.marketData?.priceChange24h ?? 0) - (a.marketData?.priceChange24h ?? 0));
  } else {
    // Trending: volume + progress
    list.sort((a, b) => {
      const volA = a.marketData?.volume24hUsd ?? 0;
      const volB = b.marketData?.volume24hUsd ?? 0;
      return (
        volB - volA ||
        (b.marketData?.graduationProgress ?? 0) - (a.marketData?.graduationProgress ?? 0)
      );
    });
  }

  return list;
});

// Why the list is empty decides what the empty state says and offers.
const emptyState = computed<{
  title: string;
  description: string;
  action: 'clear' | 'create' | null;
}>(() => {
  const q = searchQuery.value.trim();
  if (q) {
    return {
      title: `No coins match "${q}"`,
      description: 'Check the name, ticker or contract address.',
      action: 'clear',
    };
  }
  if (activeMarketTab.value === 'pinned') {
    return {
      title: 'No pinned coins yet',
      description: 'Star a coin to keep it here.',
      action: null,
    };
  }
  if (networkTokens.value.length === 0) {
    return {
      title: `No coins on ${activeNetwork.value.name} yet`,
      description: 'Be the first to launch a coin on this market!',
      action: 'create',
    };
  }
  return {
    title: 'No coins in this tab',
    description: 'Nothing fits this filter right now.',
    action: null,
  };
});

watch([searchQuery, activeMarketTab], () => {
  currentPage.value = 1;
});

const paginatedTokens = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return filteredTokens.value.slice(start, start + pageSize);
});

onMounted(async () => {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    viewMode.value = 'grid';
  }
  try {
    await tokenStore.fetchTokens();
    if (tokenStore.error.value) {
      apiError.value = tokenStore.error.value;
    }
  } catch (e) {
    apiError.value = (e as Error).message;
  }
});

// Live: new launches, market caps and volume move with every trade.
useAutoRefresh(() => tokenStore.fetchTokens(true), 15_000);

// New launches and graduations are pushed by the API (GET /api/tokens/stream) the moment they
// are indexed; refetch then rather than waiting for the poll above, which stays as the fallback.
// A burst of events (several launches in one indexed block) costs one fetch.
let streamRefetch: ReturnType<typeof setTimeout> | undefined;
async function refetchFromStream(): Promise<void> {
  if (tokenStore.loading.value) {
    // A poll is in flight with data from before this event; fetch again once it settles.
    streamRefetch = setTimeout(() => void refetchFromStream(), 500);
    return;
  }
  await tokenStore.fetchTokens(true);
}
useLaunchStream(() => {
  clearTimeout(streamRefetch);
  streamRefetch = setTimeout(() => void refetchFromStream(), 250);
});
onBeforeUnmount(() => clearTimeout(streamRefetch));
</script>

<style scoped>
.brand-gradient-text {
  background: linear-gradient(100deg, #e7239f 0%, #b05cff 55%, #e7239f 100%);
  background-size: 200% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: brand-shift 6s ease-in-out infinite;
}
@keyframes brand-shift {
  50% {
    background-position: 100% 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .brand-gradient-text {
    animation: none;
  }
}
.hero-stat {
  min-width: 8.5rem;
  border-radius: 1rem;
  border: 1px solid var(--border);
  background: color-mix(in srgb, var(--background) 65%, transparent);
  backdrop-filter: blur(10px);
  padding: 0.65rem 0.95rem;
}
.hero-stat dt {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted-foreground);
}
.hero-stat dd {
  margin-top: 0.15rem;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--foreground);
  font-variant-numeric: tabular-nums;
}
</style>
