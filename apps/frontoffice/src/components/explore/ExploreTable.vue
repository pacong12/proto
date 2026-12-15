<template>
  <div>
    <!-- Area gradients for the sparklines, defined once for every row -->
    <svg width="0" height="0" class="absolute" aria-hidden="true">
      <defs>
        <linearGradient
          v-for="(color, trend) in TREND_COLOR"
          :id="`spark-fill-${trend}`"
          :key="trend"
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop offset="0%" :stop-color="color" stop-opacity="0.28" />
          <stop offset="100%" :stop-color="color" stop-opacity="0" />
        </linearGradient>
      </defs>
    </svg>

    <Table bare class="text-sm min-w-[860px]">
      <TableHeader>
        <TableRow
          class="border-b border-border hover:bg-transparent [&_th]:whitespace-nowrap [&_th]:h-auto [&_th]:py-3 [&_th]:text-[11px] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-muted-foreground [&_th]:bg-transparent"
        >
          <TableHead class="pl-4 pr-1 w-10 text-left">#</TableHead>
          <TableHead class="pl-2 pr-3 sticky left-0 z-20 !bg-card text-left">
            {{ t('tokenCol') }}
          </TableHead>
          <TableHead class="px-3 text-right">{{ t('price') }}</TableHead>
          <TableHead title="Price since launch" class="px-3 text-right hidden lg:table-cell">
            Graph
          </TableHead>
          <TableHead class="px-3 text-right">{{ t('marketCapCol') }}</TableHead>
          <TableHead v-if="showProgress" class="px-3 text-left">Curve</TableHead>
          <TableHead class="px-3 text-right hidden md:table-cell">
            {{ t('volume24hCol') }}
          </TableHead>
          <TableHead class="px-3 text-right">{{ t('change24hCol') }}</TableHead>
          <TableHead class="pr-4 pl-1 w-24 hidden xl:table-cell"
            ><span class="sr-only">Trade</span></TableHead
          >
        </TableRow>
      </TableHeader>

      <TableBody>
        <TableRow
          v-for="(item, i) in paginatedTokens"
          :key="item.token.address"
          class="row group relative border-b border-border/50 bg-card hover:bg-muted/40 transition-colors cursor-pointer"
          @click="$emit('selectToken', item.token.address)"
        >
          <!-- Rank across pages; the top three get medal colours -->
          <TableCell class="pl-4 pr-1 py-3.5 tabular-nums text-xs font-bold">
            <span :class="rankClass(rankOf(i))">{{ rankOf(i) }}</span>
          </TableCell>

          <!-- Coin: pin, logo with chain, name and ticker; creator, age, tax and dividends below -->
          <TableCell
            class="py-3.5 pl-2 pr-3 sticky left-0 z-10 bg-card group-hover:bg-muted/40 transition-colors w-[21rem] max-w-[21rem]"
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
                @click.stop="$emit('togglePin', item.token.address)"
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
                  <OfficialTokenBadge :token="item.token" />
                </div>
                <div class="flex items-center gap-1.5 mt-1 min-w-0 text-xs text-muted-foreground">
                  <button
                    v-if="item.token.deployer"
                    type="button"
                    class="truncate min-w-0 cursor-pointer hover:text-foreground transition-colors"
                    :title="`View profile: ${userIdentity(item.token.deployer).label}`"
                    @click.stop="navigateToDeployer(item.token.deployer)"
                  >
                    {{ userIdentity(item.token.deployer).label }}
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
                    title="Holder Fee Sharing Enabled"
                  >
                    {{ item.token.taxConfig?.revenueSplit?.holders }}% Divs
                  </span>
                </div>
              </div>
            </div>
          </TableCell>

          <TableCell class="py-3.5 px-3 text-right tabular-nums text-foreground/90">
            {{
              (item.marketData?.priceUsd ?? 0) > 0 ? formatPriceUsd(item.marketData?.priceUsd) : '—'
            }}
          </TableCell>

          <!-- Graph: price since launch, line over a soft area -->
          <TableCell class="py-3.5 px-3 text-right hidden lg:table-cell">
            <svg
              class="inline-block overflow-visible"
              width="104"
              height="32"
              viewBox="0 0 72 24"
              preserveAspectRatio="none"
              fill="none"
              aria-hidden="true"
            >
              <path
                v-if="spark(item.token.address).trend !== 'flat'"
                :d="`${spark(item.token.address).d} L 72 24 L 0 24 Z`"
                :fill="`url(#spark-fill-${spark(item.token.address).trend})`"
              />
              <path
                :d="spark(item.token.address).d"
                :stroke="TREND_COLOR[spark(item.token.address).trend]"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                vector-effect="non-scaling-stroke"
              />
            </svg>
          </TableCell>

          <TableCell class="py-3.5 px-3 text-right font-bold text-foreground tabular-nums">
            {{
              (item.marketData?.marketCapUsd ?? 0) > 0
                ? `$${formatNumberCap(item.marketData?.marketCapUsd ?? 0)}`
                : '—'
            }}
          </TableCell>

          <!-- Curve: only bonding-curve launches have one; an in-pool launch trades from block one. -->
          <TableCell v-if="showProgress" class="py-3.5 px-3">
            <span
              v-if="!hasCurve(item)"
              class="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap"
              :title="item.token.version === 'v4' ? t('inPoolLiveHint') : undefined"
            >
              <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {{ item.token.version === 'v4' ? t('livePool') : t('graduated') }}
            </span>
            <div v-else class="w-32 space-y-1.5">
              <div class="flex justify-between text-[11px] tabular-nums">
                <span class="text-muted-foreground">{{ t('onCurve') }}</span>
                <span class="font-semibold text-foreground">{{ curvePct(item) }}%</span>
              </div>
              <div class="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  class="curve-fill h-full rounded-full"
                  :style="{ width: `${Math.max(curvePct(item), 2)}%` }"
                />
              </div>
            </div>
          </TableCell>

          <TableCell
            class="py-3.5 px-3 text-right text-muted-foreground tabular-nums hidden md:table-cell"
          >
            {{
              (item.marketData?.volume24hUsd ?? 0) > 0
                ? formatCompactUsd(item.marketData?.volume24hUsd)
                : '—'
            }}
          </TableCell>

          <TableCell class="py-3.5 px-3 text-right">
            <span
              class="inline-flex min-w-[4.5rem] justify-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
              :class="changeClass(item.marketData?.priceChange24h ?? 0)"
            >
              {{ (item.marketData?.priceChange24h ?? 0) > 0 ? '+' : ''
              }}{{ (item.marketData?.priceChange24h ?? 0).toFixed(2) }}%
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

    <div v-if="totalItems > pageSize" class="flex justify-center py-4 border-t border-border/60">
      <Pagination
        :current-page="currentPage"
        :total-items="totalItems"
        :page-size="pageSize"
        @update:current-page="$emit('update:currentPage', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { profilePath, userIdentity } from '@/composables/useProfiles';
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowUpRight, Star } from 'lucide-vue-next';
import { useI18n } from '@/lib/i18n';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Pagination } from '@/components/ui/pagination';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import OfficialTokenBadge from '@/components/ui/OfficialTokenBadge.vue';
import TaxTooltip from '@/components/ui/TaxTooltip.vue';
import { formatRelativeTime, formatCompactUsd, formatPriceUsd, getChainIcon } from '@/lib/utils';
import { useTokenStore } from '@/composables/useTokenStore';
import { useWallet } from '@/composables/useWallet';
import { apiFetch } from '@/lib/api-client';
import { sparklinePath, type SparkTrend } from '@/lib/sparkline';
import { readSessionCache, writeSessionCache } from '@/lib/session-cache';
import { hasCurve } from './curve';
import type { LaunchedTokenEntity, TokenMarketData } from '@goton/shared-types';

interface TokenItem {
  token: LaunchedTokenEntity;
  marketData?: TokenMarketData | null;
}

interface Props {
  paginatedTokens: TokenItem[];
  totalItems: number;
  currentPage: number;
  pageSize: number;
  currencySymbol?: string;
  isPinned: (address: string) => boolean;
}

const props = withDefaults(defineProps<Props>(), {
  currencySymbol: 'ETH',
});

const { t } = useI18n();

defineEmits<{
  (e: 'selectToken', address: string): void;
  (e: 'togglePin', address: string): void;
  (e: 'update:currentPage', page: number): void;
}>();

const router = useRouter();
const tokenStore = useTokenStore();
const { activeNetwork } = useWallet();

// Sparklines: each token's price from launch to now (GET /api/sparklines), for the active chain.
const TREND_COLOR: Record<SparkTrend, string> = {
  up: '#22c55e',
  down: '#ef4444',
  flat: '#71717a',
};
// Last copy per chain from this tab, so the graphs draw with the rows instead of after them.
const sparkCacheKey = () => `goton:sparklines:${activeNetwork.value.chainId}`;
const sparklines = ref<Record<string, number[]>>(
  readSessionCache<Record<string, number[]>>(sparkCacheKey(), 10 * 60_000) ?? {},
);
async function loadSparklines() {
  const cached = readSessionCache<Record<string, number[]>>(sparkCacheKey(), 10 * 60_000);
  if (cached) sparklines.value = cached;
  try {
    const res = await apiFetch<{ success: boolean; data: Record<string, number[]> }>(
      `/api/sparklines?chainId=${activeNetwork.value.chainId}`,
    );
    if (res.success) {
      sparklines.value = res.data;
      writeSessionCache(sparkCacheKey(), res.data);
    }
  } catch {
    // Leave the level placeholder lines.
  }
}
function spark(address: string) {
  return sparklinePath(sparklines.value[address.toLowerCase()], 72, 24);
}
onMounted(loadSparklines);
watch(() => activeNetwork.value.chainId, loadSparklines);
/** The progress column only earns its room when a listed coin is still on its curve. */
const showProgress = computed(() => props.paginatedTokens.some(hasCurve));

function navigateToDeployer(deployerAddress: string) {
  if (!deployerAddress) return;
  router.push(profilePath(deployerAddress));
}

/** Rank across pages, so page 2 starts at 16. */
function rankOf(i: number): number {
  return (props.currentPage - 1) * props.pageSize + i + 1;
}

/** Gold, silver and bronze for the top three; plain muted after that. */
function rankClass(rank: number): string {
  if (rank === 1) return 'text-amber-400';
  if (rank === 2) return 'text-zinc-300';
  if (rank === 3) return 'text-orange-400';
  return 'text-muted-foreground/70';
}

function curvePct(item: TokenItem): number {
  return Math.round((item.marketData?.graduationProgress ?? 0) * 100);
}

function changeClass(change: number): string {
  if (change > 0) return 'bg-emerald-500/12 text-emerald-500';
  if (change < 0) return 'bg-rose-500/12 text-rose-500';
  return 'bg-muted text-muted-foreground';
}

function formatNumberCap(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return val.toFixed(0);
}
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
</style>
