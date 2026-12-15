<template>
  <div class="space-y-6 sm:space-y-8 max-w-7xl mx-auto font-sans">
    <!-- Header -->
    <motion.div
      class="flex flex-col md:flex-row md:items-end justify-between gap-4"
      :initial="{ opacity: 0, y: 12 }"
      :animate="{ opacity: 1, y: 0 }"
      :transition="{ type: 'spring', stiffness: 160, damping: 22 }"
    >
      <div>
        <div class="flex items-center gap-2.5 flex-wrap">
          <h1 class="text-display font-extrabold tracking-tight text-foreground">
            {{ t('protocolAnalytics') }}
          </h1>
          <span
            class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold bg-card border border-border text-foreground"
          >
            <span class="relative flex h-1.5 w-1.5" aria-hidden="true">
              <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            <img
              :src="getChainIcon(activeNetwork)"
              :alt="activeNetwork.name"
              class="w-3.5 h-3.5 object-contain rounded-full"
            />
            {{ activeNetwork.name }}
          </span>
        </div>
        <p class="text-sm text-muted-foreground mt-1 leading-relaxed">
          {{ t('analyticsScopeNote', { network: activeNetwork.name }) }}
        </p>
      </div>
    </motion.div>

    <!-- Error Banner -->
    <div
      v-if="fetchError"
      class="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-2xl p-4 flex items-center justify-between gap-3"
    >
      <div class="flex items-center gap-2">
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span>{{
          t('analyticsLoadFailed', { network: activeNetwork.name, error: fetchError })
        }}</span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        class="h-7 text-xs font-semibold cursor-pointer"
        @click="fetchAnalytics"
      >
        {{ t('analyticsRetry') }}
      </Button>
    </div>

    <!-- 1. KPI tiles: rise in a stagger, glow around the pointer -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <motion.div
        v-for="(kpi, i) in kpis"
        :key="kpi.key"
        class="flex"
        :initial="{ opacity: 0, y: 16 }"
        :while-in-view="{
          opacity: 1,
          y: 0,
          transition: { type: 'spring', stiffness: 260, damping: 24, delay: i * 0.06 },
        }"
        :in-view-options="{ once: true, amount: 0.2 }"
        :while-hover="{ y: -3 }"
      >
        <SpotlightCard class="w-full">
          <div class="p-4 sm:p-5 space-y-3 h-full flex flex-col">
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs sm:text-sm font-medium text-muted-foreground leading-tight">
                {{ kpi.label }}
              </p>
              <span
                class="kpi-icon inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                :class="kpi.tint"
              >
                <component :is="kpi.icon" class="w-4 h-4" />
              </span>
            </div>
            <motion.p
              :key="kpi.value"
              class="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground tabular-nums"
              :initial="{ opacity: 0, y: 6 }"
              :animate="{ opacity: 1, y: 0 }"
              :transition="{ duration: 0.3 }"
            >
              {{ kpi.value }}
            </motion.p>
            <p class="text-xs text-muted-foreground leading-snug mt-auto">{{ kpi.caption }}</p>
            <p v-if="kpi.note" class="text-xs text-muted-foreground">{{ kpi.note }}</p>
          </div>
        </SpotlightCard>
      </motion.div>
    </div>

    <!-- 2. Chart panel -->
    <motion.section
      class="chart-panel relative overflow-hidden p-5 sm:p-7 rounded-3xl border border-border bg-card space-y-6"
      :initial="{ opacity: 0, y: 16 }"
      :while-in-view="{ opacity: 1, y: 0 }"
      :in-view-options="{ once: true, amount: 0.15 }"
      :transition="{ type: 'spring', stiffness: 160, damping: 24 }"
    >
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="space-y-1">
          <p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {{ metricOptions.find((m) => m.value === activeMetric)?.label }} &middot;
            {{ rangeLabel }}
          </p>
          <AnimatePresence mode="wait">
            <motion.p
              :key="`${activeMetric}-${range}-${currentFigureDisplay}`"
              class="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground tabular-nums"
              :initial="{ opacity: 0, y: 10, filter: 'blur(4px)' }"
              :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
              :exit="{ opacity: 0, y: -8, filter: 'blur(4px)' }"
              :transition="{ duration: 0.25 }"
            >
              {{ currentFigureDisplay }}
            </motion.p>
          </AnimatePresence>
          <p v-if="range === '24h'" class="text-xs text-muted-foreground">
            {{ currentFigureSubtitle }}
          </p>
        </div>

        <!-- Segmented controls; each has one pill that slides to the active option -->
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <div class="seg" role="group" aria-label="Range">
            <button
              v-for="r in rangeOptions"
              :key="r.value"
              type="button"
              class="seg-btn"
              :class="range === r.value ? 'text-primary-foreground' : ''"
              :aria-pressed="range === r.value"
              @click="range = r.value"
            >
              <motion.span
                v-if="range === r.value"
                layout-id="analytics-range-pill"
                class="absolute inset-0 rounded-full bg-primary"
                :transition="{ type: 'spring', stiffness: 500, damping: 38 }"
              />
              <span class="relative">{{ r.label }}</span>
            </button>
          </div>

          <div class="seg" role="group" aria-label="Metric">
            <button
              v-for="m in metricOptions"
              :key="m.value"
              type="button"
              class="seg-btn"
              :class="activeMetric === m.value ? 'text-foreground' : ''"
              :aria-pressed="activeMetric === m.value"
              @click="activeMetric = m.value"
            >
              <motion.span
                v-if="activeMetric === m.value"
                layout-id="analytics-metric-pill"
                class="absolute inset-0 rounded-full bg-muted ring-1 ring-border"
                :transition="{ type: 'spring', stiffness: 500, damping: 38 }"
              />
              <span class="relative">{{ m.label }}</span>
            </button>
          </div>

          <div class="seg" role="group" aria-label="Chart style">
            <button
              v-for="mode in chartModes"
              :key="mode.value"
              type="button"
              class="seg-btn !px-2"
              :class="chartMode === mode.value ? 'text-foreground' : ''"
              :title="mode.label"
              :aria-label="mode.label"
              :aria-pressed="chartMode === mode.value"
              @click="chartMode = mode.value"
            >
              <motion.span
                v-if="chartMode === mode.value"
                layout-id="analytics-mode-pill"
                class="absolute inset-0 rounded-full bg-muted ring-1 ring-border"
                :transition="{ type: 'spring', stiffness: 500, damping: 38 }"
              />
              <component :is="mode.icon" class="relative w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <!-- The chart fades across when the metric, range or style changes -->
      <AnimatePresence mode="wait">
        <motion.div
          :key="`${activeMetric}-${range}-${chartMode}`"
          :initial="{ opacity: 0, y: 8 }"
          :animate="{ opacity: 1, y: 0 }"
          :exit="{ opacity: 0 }"
          :transition="{ duration: 0.25 }"
        >
          <ShadcnAreaChart
            :data="currentChartData"
            :height="260"
            :color="
              activeMetric === 'volume'
                ? 'var(--chart-2)'
                : activeMetric === 'launches'
                  ? 'var(--chart-1)'
                  : 'var(--chart-3)'
            "
            :gradient-id="`shadcn-${activeMetric}-gradient`"
            :is-currency="activeMetric !== 'launches'"
            :unit="activeMetric === 'launches' ? t('analyticsUnitTokens') : ''"
            :mode="chartMode"
          />
        </motion.div>
      </AnimatePresence>
    </motion.section>

    <!-- Weekly and monthly leaders: traders, creators, referrers -->
    <LeaderboardSection />

    <!-- 3. Top coins, in the launchpad table style -->
    <motion.section
      class="space-y-3"
      :initial="{ opacity: 0, y: 16 }"
      :while-in-view="{ opacity: 1, y: 0 }"
      :in-view-options="{ once: true, amount: 0.1 }"
      :transition="{ type: 'spring', stiffness: 160, damping: 24 }"
    >
      <div class="flex items-end justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-foreground tracking-tight">
            Top coins on {{ activeNetwork.name }}
          </h2>
          <p class="text-xs text-muted-foreground">
            Ranked by 24h trading volume and bonding curve progress.
          </p>
        </div>
        <RouterLink
          to="/launchpad"
          class="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          See all
          <ArrowRight class="w-3.5 h-3.5" />
        </RouterLink>
      </div>

      <Empty
        v-if="topCoins.length === 0"
        title="No coins yet"
        description="No active tokens indexed on this network yet."
      />

      <div v-else class="rounded-2xl border border-border bg-card overflow-hidden">
        <div class="overflow-x-auto">
          <Table bare class="text-sm min-w-[640px]">
            <TableHeader>
              <TableRow
                class="border-b border-border hover:bg-transparent [&_th]:whitespace-nowrap [&_th]:h-auto [&_th]:py-3 [&_th]:text-[11px] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-muted-foreground [&_th]:bg-transparent"
              >
                <TableHead class="pl-4 pr-1 w-10 text-left">#</TableHead>
                <TableHead class="px-3 text-left">Token</TableHead>
                <TableHead class="px-3 text-right">Market cap</TableHead>
                <TableHead class="px-3 text-right hidden sm:table-cell">24h volume</TableHead>
                <TableHead class="px-3 text-right">24h</TableHead>
                <TableHead class="pr-4 pl-1 w-24 hidden md:table-cell"
                  ><span class="sr-only">Trade</span></TableHead
                >
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow
                v-for="(tItem, idx) in topCoins"
                :key="tItem.token.address"
                class="row group border-b border-border/50 last:border-0 bg-card hover:bg-muted/40 transition-colors cursor-pointer"
                @click="router.push(`/token/${tItem.token.address}`)"
              >
                <TableCell class="pl-4 pr-1 py-3.5 tabular-nums text-xs font-bold">
                  <span :class="rankTextClass(idx + 1)">{{ idx + 1 }}</span>
                </TableCell>
                <TableCell class="px-3 py-3.5">
                  <div class="flex items-center gap-3 min-w-0">
                    <OptimizedImage
                      :src="tItem.token.logo"
                      :alt="tItem.token.name"
                      :fallback-text="tItem.token.symbol"
                      :width="38"
                      :height="38"
                      class="rounded-2xl ring-1 ring-border shrink-0 transition-transform duration-300 group-hover:scale-105"
                    />
                    <div class="min-w-0">
                      <span class="font-semibold text-[15px] text-foreground truncate block">
                        {{ tItem.token.name }}
                      </span>
                      <span
                        class="text-[11px] font-medium text-muted-foreground rounded-md bg-muted px-1.5 py-px"
                        >{{ tItem.token.symbol }}</span
                      >
                    </div>
                  </div>
                </TableCell>
                <TableCell class="px-3 py-3.5 text-right font-bold text-foreground tabular-nums">
                  {{ formatMarketCap(tItem.marketData?.marketCapUsd) }}
                </TableCell>
                <TableCell
                  class="px-3 py-3.5 text-right text-muted-foreground tabular-nums hidden sm:table-cell"
                >
                  {{
                    (tItem.marketData?.volume24hUsd ?? 0) > 0
                      ? formatCompactUsd(tItem.marketData?.volume24hUsd)
                      : '—'
                  }}
                </TableCell>
                <TableCell class="px-3 py-3.5 text-right">
                  <span
                    class="inline-flex min-w-[4.5rem] justify-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
                    :class="changePillClass(tItem.marketData?.priceChange24h ?? 0)"
                  >
                    {{ (tItem.marketData?.priceChange24h ?? 0) > 0 ? '+' : ''
                    }}{{ (tItem.marketData?.priceChange24h ?? 0).toFixed(1) }}%
                  </span>
                </TableCell>
                <TableCell class="pr-4 pl-1 py-3.5 text-right hidden md:table-cell">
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
      </div>
    </motion.section>

    <!-- 4. Contracts registry -->
    <motion.section
      class="space-y-3"
      :initial="{ opacity: 0, y: 16 }"
      :while-in-view="{ opacity: 1, y: 0 }"
      :in-view-options="{ once: true, amount: 0.1 }"
      :transition="{ type: 'spring', stiffness: 160, damping: 24 }"
    >
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 class="text-lg font-bold text-foreground tracking-tight">
            {{ t('deployedContracts') }}
          </h2>
          <p class="text-xs text-muted-foreground">
            {{ t('deployedContractsDesc', { network: activeNetwork.name }) }}
          </p>
        </div>
        <span
          class="text-xs text-muted-foreground self-start sm:self-auto rounded-full border border-border px-2.5 py-0.5 tabular-nums"
        >
          Chain ID {{ activeNetwork.chainId }}
        </span>
      </div>

      <div class="grid gap-2.5 sm:grid-cols-2 text-xs">
        <div
          v-for="c in contractEntries"
          :key="c.name"
          class="contract group flex flex-col gap-2 p-4 bg-card rounded-2xl border border-border transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#e7239f]/40"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm text-foreground font-bold">{{ c.name }}</span>
            <span
              v-if="isContractDeployed(c.address)"
              class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-500"
            >
              <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Active
            </span>
            <span
              v-else
              class="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground"
            >
              Pending
            </span>
          </div>

          <div class="flex items-center gap-2 min-w-0">
            <span
              class="flex-1 min-w-0 truncate font-mono text-[11px] text-muted-foreground select-all"
              :title="c.address"
            >
              {{ c.address || '—' }}
            </span>

            <template v-if="isContractDeployed(c.address)">
              <a
                :href="`${activeNetwork.blockExplorer}/address/${c.address}`"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition"
                title="View on block explorer"
                :aria-label="`View ${c.name} on block explorer`"
              >
                <ExternalLink class="w-3.5 h-3.5" />
              </a>
              <motion.button
                type="button"
                class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
                :title="copiedAddress === c.address ? 'Copied!' : 'Copy contract address'"
                :aria-label="`Copy ${c.name} contract address`"
                :while-press="{ scale: 0.85 }"
                @click="copyContractAddress(c.address)"
              >
                <AnimatePresence mode="wait">
                  <motion.span
                    :key="copiedAddress === c.address ? 'ok' : 'copy'"
                    class="inline-flex"
                    :initial="{ scale: 0.5, opacity: 0 }"
                    :animate="{ scale: 1, opacity: 1 }"
                    :exit="{ scale: 0.5, opacity: 0 }"
                    :transition="{ duration: 0.15 }"
                  >
                    <Check
                      v-if="copiedAddress === c.address"
                      class="w-3.5 h-3.5 text-emerald-500"
                    />
                    <Copy v-else class="w-3.5 h-3.5" />
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </template>
          </div>
        </div>
      </div>
    </motion.section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useAutoRefresh } from '@/composables/useAutoRefresh';
import { useRouter } from 'vue-router';
import { apiFetch } from '@/lib/api-client';
import { AnimatePresence, motion } from 'motion-v';
import {
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  Activity,
  ArrowRight,
  ArrowUpRight,
  Rocket,
  Flame,
  Coins,
  BarChart2,
} from 'lucide-vue-next';
import { useI18n } from '@/lib/i18n';
import { useWallet } from '@/composables/useWallet';
import { useTokenStore } from '@/composables/useTokenStore';
import { Empty } from '@/components/ui/empty';
import SpotlightCard from '@/components/fx/SpotlightCard.vue';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import LeaderboardSection from '@/components/LeaderboardSection.vue';
import { ShadcnAreaChart, type ChartDataPoint } from '@/components/ui/chart';
import { formatCompactUsd, getChainIcon, formatMarketCap } from '@/lib/utils';

const { t } = useI18n();
const router = useRouter();
const { activeNetwork } = useWallet();
const { networkTokens, fetchTokens } = useTokenStore();

/** One chart bucket of /api/analytics: `start`/`end` are epoch ms, `label` its end relative to now. */
interface AnalyticsBucket {
  label: string;
  start: number;
  end: number;
  value: number;
}

type AnalyticsRange = '24h' | '30d' | '12m';

interface AnalyticsData {
  chainId: number;
  /** Absent from servers older than the range parameter: they only report 24h. */
  range?: AnalyticsRange;
  tokensLaunched?: number;
  quoteSymbol: string;
  totalTokens: number;
  tokensLaunched24h: number;
  totalVolumeUsd: string;
  /** Real BuybackExecuted events, all time; USD at the current quote price. */
  buyback: {
    totalBurns: number;
    totalBurnedTokens: string;
    totalBuybackQuote: string;
    totalBuybackUsd: string;
  };
  /** Estimate: last 24h trades x each token's buy/sell tax (creator and protocol shares). */
  taxFees: { totalQuote: string; totalUsd: string; tradesWithoutTaxData: number };
  volumeHistory: AnalyticsBucket[];
  tokenHistory: AnalyticsBucket[];
  feeHistory: AnalyticsBucket[];
}

const NO_FIGURE = '\u2014';
const EMPTY_CHART_LABELS = ['-20h', '-16h', '-12h', '-8h', '-4h', 'now'];

const response = ref<AnalyticsData | null>(null);
/** The 24h figures (KPI cards), only while they are the active network's. */
const analytics = computed(() =>
  response.value?.chainId === activeNetwork.value.chainId ? response.value : null,
);

// The chart's window. 24h reuses the KPI response; daily and monthly fetch their own.
const range = ref<AnalyticsRange>('24h');
const rangeResponse = ref<AnalyticsData | null>(null);
const rangeOptions = computed(() => [
  { label: t('analyticsRange24h'), value: '24h' as const },
  { label: t('analyticsRangeDaily'), value: '30d' as const },
  { label: t('analyticsRangeMonthly'), value: '12m' as const },
]);
const rangeLabel = computed(() =>
  range.value === '30d'
    ? t('analyticsLast30d')
    : range.value === '12m'
      ? t('analyticsLast12m')
      : t('analyticsLast24h'),
);
/** The figures behind the chart and its headline: the selected window's, for this network. */
const chartAnalytics = computed(() => {
  if (range.value === '24h') return analytics.value;
  const r = rangeResponse.value;
  return r?.chainId === activeNetwork.value.chainId && r.range === range.value ? r : null;
});
const loading = ref(false);
const fetchError = ref<string | null>(null);
const copiedAddress = ref<string | null>(null);

// Interactive Chart Controls (Pons x Shadcn /charts)
type AnalyticsMetric = 'volume' | 'launches' | 'fees';
const activeMetric = ref<AnalyticsMetric>('volume');
const chartMode = ref<'area' | 'bar'>('area');

const metricOptions = computed(() => [
  { label: t('analyticsMetricVolume'), value: 'volume' as const },
  { label: t('analyticsMetricLaunches'), value: 'launches' as const },
  { label: t('analyticsMetricFees'), value: 'fees' as const },
]);

function formatUsd(value: string, digits = 0): string {
  const usd = (Number(value) || 0).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `$${usd}`;
}

const formattedVolume = computed(() =>
  analytics.value ? formatUsd(analytics.value.totalVolumeUsd) : NO_FIGURE,
);

const formattedBuyback = computed(() =>
  analytics.value ? formatUsd(analytics.value.buyback.totalBuybackUsd, 2) : NO_FIGURE,
);

const buybackCaption = computed(() => {
  const buyback = analytics.value?.buyback;
  if (!buyback) return t('analyticsBuybackCaptionEmpty');
  return t('analyticsBuybackCaption', {
    tokens: (Number(buyback.totalBurnedTokens) || 0).toLocaleString(undefined, {
      maximumFractionDigits: 0,
    }),
    quote: (Number(buyback.totalBuybackQuote) || 0).toLocaleString(undefined, {
      maximumFractionDigits: 4,
    }),
    symbol: analytics.value!.quoteSymbol,
    count: buyback.totalBurns.toLocaleString(),
  });
});

const formattedTaxQuote = computed(() => {
  if (!analytics.value) return NO_FIGURE;
  const quote = (Number(analytics.value.taxFees.totalQuote) || 0).toLocaleString(undefined, {
    maximumFractionDigits: 4,
  });
  return `\u2248 ${quote} ${analytics.value.quoteSymbol}`;
});

const dayLabel = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const monthLabel = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
});

/** 24h buckets read "-4h"/"now"; days and months come as UTC dates and read "14 Nov" / "Nov 26". */
function bucketLabel(bucket: { label: string; start?: number }): string {
  if (bucket.label === 'now') return t('analyticsNow');
  if (bucket.start === undefined) return bucket.label;
  if (/^\d{4}-\d{2}-\d{2}$/.test(bucket.label)) return dayLabel.format(bucket.start);
  if (/^\d{4}-\d{2}$/.test(bucket.label)) return monthLabel.format(bucket.start);
  return bucket.label;
}

function toChartData(buckets?: AnalyticsBucket[]): ChartDataPoint[] {
  const points = buckets ?? EMPTY_CHART_LABELS.map((label) => ({ label, value: 0 }));
  return points.map((b) => ({ label: bucketLabel(b), value: b.value }));
}

const currentChartData = computed(() => {
  const data = chartAnalytics.value;
  if (activeMetric.value === 'launches') return toChartData(data?.tokenHistory);
  if (activeMetric.value === 'fees') return toChartData(data?.feeHistory);
  return toChartData(data?.volumeHistory);
});

const currentFigureDisplay = computed(() => {
  const data = chartAnalytics.value;
  if (!data) return NO_FIGURE;
  if (activeMetric.value === 'launches') {
    const launched = range.value === '24h' ? data.tokensLaunched24h : (data.tokensLaunched ?? 0);
    return t('analyticsTokensCount', { count: launched.toLocaleString() });
  }
  if (activeMetric.value === 'fees') {
    return `\u2248 ${formatUsd(data.taxFees.totalUsd)}`;
  }
  return formatUsd(data.totalVolumeUsd);
});

const currentFigureSubtitle = computed(() => {
  if (activeMetric.value === 'launches') return t('analyticsLaunchesSubtitle');
  if (activeMetric.value === 'fees') return t('analyticsFeesSubtitle');
  return t('analyticsVolumeSubtitle');
});

// Top coins on this network
/** The four headline figures, as tiles. */
const kpis = computed(() => [
  {
    key: 'volume',
    label: t('totalTradingVolume'),
    value: formattedVolume.value,
    caption: t('analyticsVolumeCaption'),
    icon: Activity,
    tint: 'bg-emerald-500/12 text-emerald-500',
    note: '',
  },
  {
    key: 'tokens',
    label: t('totalTokensLaunched'),
    value: analytics.value ? analytics.value.totalTokens.toLocaleString() : NO_FIGURE,
    caption: t('analyticsTokensCaption', { network: activeNetwork.value.name }),
    icon: Rocket,
    tint: 'bg-sky-500/12 text-sky-500',
    note: '',
  },
  {
    key: 'buyback',
    label: t('protocolBuybackAndBurn'),
    value: formattedBuyback.value,
    caption: buybackCaption.value,
    icon: Flame,
    tint: 'bg-rose-500/12 text-rose-500',
    note: '',
  },
  {
    key: 'tax',
    label: t('analyticsTaxEstimateTitle'),
    value: formattedTaxQuote.value,
    caption: t('analyticsTaxEstimateCaption'),
    icon: Coins,
    tint: 'bg-amber-500/12 text-amber-500',
    note: analytics.value?.taxFees.tradesWithoutTaxData
      ? t('analyticsTaxMissing', {
          count: analytics.value.taxFees.tradesWithoutTaxData.toLocaleString(),
        })
      : '',
  },
]);

const chartModes = [
  { value: 'area' as const, label: 'Area chart', icon: Activity },
  { value: 'bar' as const, label: 'Bar chart', icon: BarChart2 },
];

function rankTextClass(rank: number): string {
  if (rank === 1) return 'text-amber-500';
  if (rank === 2) return 'text-slate-400';
  if (rank === 3) return 'text-orange-500';
  return 'text-muted-foreground';
}
function changePillClass(pct: number): string {
  if (pct === 0) return 'bg-muted text-muted-foreground';
  return pct > 0 ? 'bg-emerald-500/12 text-emerald-500' : 'bg-rose-500/12 text-rose-500';
}

const topCoins = computed(() => {
  return [...networkTokens.value]
    .sort(
      (a, b) =>
        (b.marketData?.volume24hUsd ?? 0) - (a.marketData?.volume24hUsd ?? 0) ||
        (b.marketData?.marketCapUsd ?? 0) - (a.marketData?.marketCapUsd ?? 0),
    )
    .slice(0, 5);
});

const contractEntries = computed(() => {
  const c = activeNetwork.value.contracts;
  const entries: { name: string; address?: `0x${string}` }[] = [
    { name: 'Launchpad Factory', address: c.factoryV2 || c.factory },
    { name: 'Graduator (Uniswap V4)', address: c.graduator },
    { name: 'Goton Hook (Uniswap V4)', address: c.memeHook },
    { name: 'Goton V4 Router', address: c.router },
    { name: 'Goton V4 Buyback', address: c.buyback },
    { name: 'Limit Orders', address: c.limitOrders },
    { name: 'Uniswap V4 PoolManager', address: c.poolManagerV4 },
    { name: 'Uniswap Universal Router', address: c.universalRouter },
  ];
  // The v4 stack only: liquidity is locked by the graduator / factory, so the pre-v4 locker and
  // Uniswap V3 contracts (still in the chain config for old tokens) are not listed.
  return entries.filter((e): e is { name: string; address: `0x${string}` } =>
    isContractDeployed(e.address),
  );
});

function isContractDeployed(address?: string): boolean {
  if (!address) return false;
  return address !== '0x0000000000000000000000000000000000000000';
}

function copyContractAddress(address: string) {
  if (typeof window === 'undefined') return;
  navigator.clipboard.writeText(address).catch(() => {});
  copiedAddress.value = address;
  setTimeout(() => {
    if (copiedAddress.value === address) {
      copiedAddress.value = null;
    }
  }, 2000);
}

let latestRequest = 0;

type AnalyticsEnvelope = {
  success: boolean;
  data: AnalyticsData | null;
  error?: { message?: string };
};

/** One request for a window; a dropped connection or timeout is retried once before it fails. */
async function requestAnalytics(window: AnalyticsRange): Promise<AnalyticsEnvelope> {
  const url = `/api/analytics?chainId=${activeNetwork.value.chainId}&range=${window}`;
  try {
    return await apiFetch<AnalyticsEnvelope>(url);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return apiFetch<AnalyticsEnvelope>(url);
  }
}

async function fetchAnalytics() {
  // A slower answer for the previous network or window must not replace the current one's.
  const request = ++latestRequest;
  const selected = range.value;
  loading.value = true;
  try {
    const [day, ranged] = await Promise.all([
      requestAnalytics('24h'),
      selected === '24h' ? null : requestAnalytics(selected).catch(() => null),
    ]);
    if (request !== latestRequest) return;
    if (day.success && day.data) {
      response.value = day.data;
      fetchError.value = null;
    } else if (!response.value) {
      fetchError.value = day.error?.message || t('analyticsUnexpectedResponse');
    }
    if (ranged?.success && ranged.data) rangeResponse.value = ranged.data;
  } catch (err) {
    if (request !== latestRequest) return;
    // A failed background refresh keeps the figures already on screen.
    if (!response.value) {
      fetchError.value = (err as Error).message || t('analyticsUnexpectedResponse');
    }
  } finally {
    if (request === latestRequest) loading.value = false;
  }
}

watch(range, () => fetchAnalytics());

watch(
  () => activeNetwork.value.chainId,
  () => {
    response.value = null;
    fetchError.value = null;
    fetchAnalytics();
  },
);

onMounted(() => {
  fetchAnalytics();
  // Top coins read the shared token list, which is empty when this page is opened directly.
  void fetchTokens();
});

// Live: volume, launches and top coins move with every trade.
useAutoRefresh(() => Promise.all([fetchAnalytics(), fetchTokens()]), 30_000);
</script>

<style scoped>
.seg {
  display: inline-flex;
  align-items: center;
  gap: 0.125rem;
  padding: 0.2rem;
  border-radius: 9999px;
  border: 1px solid var(--border);
  background: var(--card);
}
.seg-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 1.85rem;
  padding: 0 0.75rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--muted-foreground);
  cursor: pointer;
  user-select: none;
  transition: color 0.2s ease;
}
.seg-btn:hover {
  color: var(--foreground);
}
.chart-panel::before {
  content: '';
  position: absolute;
  top: -40%;
  right: -10%;
  width: 55%;
  height: 90%;
  border-radius: 9999px;
  background: radial-gradient(closest-side, rgba(231, 35, 159, 0.1), transparent);
  pointer-events: none;
}
.kpi-icon {
  transition: transform 0.3s ease;
}
.spotlight:hover .kpi-icon {
  transform: rotate(-8deg) scale(1.1);
}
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
</style>
