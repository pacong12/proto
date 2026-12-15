<template>
  <div class="space-y-6">
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      <!-- Cards rise in a short stagger as they scroll into view and lift under the pointer. -->
      <motion.div
        v-for="(item, index) in paginatedTokens"
        :key="item.token.address"
        class="flex"
        :initial="{ opacity: 0, y: 14 }"
        :while-in-view="{
          opacity: 1,
          y: 0,
          transition: {
            type: 'spring',
            stiffness: 320,
            damping: 28,
            delay: Math.min(index, 8) * 0.035,
          },
        }"
        :in-view-options="{ once: true, amount: 0.05, margin: '0px 0px -40px 0px' }"
        :while-hover="{ y: -3 }"
        :while-press="{ scale: 0.985 }"
        :transition="{ type: 'spring', stiffness: 400, damping: 30 }"
      >
        <Card
          class="group w-full hover:border-foreground/30 hover:shadow-md transition-[border-color,box-shadow] p-4 cursor-pointer rounded-2xl bg-card border border-border flex flex-col justify-between space-y-3"
          @click="$emit('selectToken', item.token.address)"
        >
          <div class="space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="relative shrink-0">
                  <OptimizedImage
                    :src="item.token.logo"
                    :alt="item.token.name"
                    :fallback-text="item.token.symbol"
                    :width="42"
                    :height="42"
                    class="rounded-lg border border-border object-cover shrink-0 ring-1 ring-border group-hover:ring-primary/50 transition"
                  />
                  <img
                    :src="getChainIcon(tokenStore.getTokenNetwork(item.token))"
                    :alt="tokenStore.getTokenNetwork(item.token).name"
                    :title="tokenStore.getTokenNetwork(item.token).name"
                    class="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-card bg-card object-contain"
                  />
                </div>
                <div class="truncate">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <h3
                      class="font-semibold text-base text-foreground truncate group-hover:underline underline-offset-2"
                    >
                      {{ item.token.name }}
                    </h3>
                    <OfficialTokenBadge :token="item.token" />
                  </div>
                  <div class="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <span>{{ item.token.symbol }}</span>
                    <span>&middot;</span>
                    <span>{{ formatRelativeTime(item.token.createdAt) }}</span>
                    <template v-if="item.token.deployer">
                      <span>&middot;</span>
                      <button
                        type="button"
                        class="hover:text-foreground transition-colors hover:underline underline-offset-2 cursor-pointer truncate max-w-[120px]"
                        :title="`View profile: ${userIdentity(item.token.deployer).label}`"
                        @click.stop="navigateToDeployer(item.token.deployer)"
                      >
                        {{ userIdentity(item.token.deployer).label }}
                      </button>
                    </template>
                  </div>
                </div>
              </div>

              <!-- Top-right: Pin Button + Price Change -->
              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  class="min-w-6 min-h-6 inline-flex items-center justify-center p-1 rounded-lg transition-transform hover:scale-110 cursor-pointer select-none"
                  :class="
                    isPinned(item.token.address)
                      ? 'text-amber-400'
                      : 'text-muted-foreground/35 hover:text-amber-400'
                  "
                  :title="isPinned(item.token.address) ? 'Unpin coin' : 'Pin to Watchlist'"
                  :aria-label="isPinned(item.token.address) ? 'Unpin coin' : 'Pin to Watchlist'"
                  @click.stop="$emit('togglePin', item.token.address)"
                >
                  <Star
                    class="w-4 h-4"
                    :class="isPinned(item.token.address) ? 'fill-amber-400 text-amber-400' : ''"
                  />
                </button>
                <span
                  class="text-sm font-bold"
                  :class="
                    (item.marketData?.priceChange24h ?? 0) >= 0
                      ? 'text-emerald-500'
                      : 'text-rose-500'
                  "
                >
                  {{ (item.marketData?.priceChange24h ?? 0) >= 0 ? '+' : ''
                  }}{{ (item.marketData?.priceChange24h ?? 0).toFixed(2) }}%
                </span>
              </div>
            </div>

            <!-- Price & MCap -->
            <div class="grid grid-cols-2 gap-2 pt-3 border-t border-border text-sm tabular-nums">
              <div>
                <span class="text-xs text-muted-foreground block">{{ t('marketCapCol') }}</span>
                <span class="font-bold text-sm text-foreground">
                  {{ formatMarketCap(item.marketData?.marketCapUsd) }}
                </span>
              </div>
              <div class="text-right">
                <span class="text-xs text-muted-foreground block">{{ t('volume24hCol') }}</span>
                <span class="font-semibold text-muted-foreground">
                  {{
                    (item.marketData?.volume24hUsd ?? 0) > 0
                      ? formatCompactUsd(item.marketData?.volume24hUsd)
                      : '—'
                  }}
                </span>
              </div>
            </div>

            <!-- Tax and where it goes, as plain text -->
            <div class="flex items-center gap-1.5 flex-wrap text-xs text-muted-foreground">
              <TaxTooltip
                :buy-tax-bps="item.token.taxConfig?.buyTaxBps"
                :sell-tax-bps="item.token.taxConfig?.sellTaxBps"
                custom-class="text-xs"
              />
              <span v-if="item.token.version !== 'v4' && !hasCurve(item)" class="text-emerald-500"
                >&middot; {{ t('graduated') }}</span
              >
              <span
                v-if="(item.token.taxConfig?.revenueSplit?.holders ?? 0) > 0"
                class="text-sky-500"
                >&middot; {{ item.token.taxConfig?.revenueSplit?.holders }}% Divs</span
              >
              <span
                v-if="(item.token.taxConfig?.revenueSplit?.buyback ?? 0) > 0"
                class="text-amber-500"
                >&middot; {{ item.token.taxConfig?.revenueSplit?.buyback }}% Buyback</span
              >
            </div>

            <!-- Curve progress: only a launch still on its curve has any to show. -->
            <div v-if="hasCurve(item)" class="space-y-1 pt-1">
              <div class="flex justify-between text-sm">
                <span class="text-muted-foreground">{{ t('bondingCurveProgress') }}</span>
                <span class="font-semibold text-foreground tabular-nums">
                  {{ ((item.marketData?.graduationProgress ?? 0) * 100).toFixed(1) }}%
                </span>
              </div>
              <Progress
                :model-value="(item.marketData?.graduationProgress ?? 0) * 100"
                class="h-1.5 rounded-full"
              />
            </div>
          </div>
        </Card>
      </motion.div>
    </div>

    <!-- Pagination in Grid View -->
    <div v-if="totalItems > pageSize" class="flex justify-center pt-4">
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
import { useRouter } from 'vue-router';
import { Star } from 'lucide-vue-next';
import { motion } from 'motion-v';
import { useI18n } from '@/lib/i18n';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Pagination } from '@/components/ui/pagination';
import TaxTooltip from '@/components/ui/TaxTooltip.vue';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import OfficialTokenBadge from '@/components/ui/OfficialTokenBadge.vue';
import { formatRelativeTime, formatCompactUsd, getChainIcon, formatMarketCap } from '@/lib/utils';
import { useTokenStore } from '@/composables/useTokenStore';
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
  isPinned: (address: string) => boolean;
}

defineProps<Props>();

const { t } = useI18n();

defineEmits<{
  (e: 'selectToken', address: string): void;
  (e: 'togglePin', address: string): void;
  (e: 'update:currentPage', page: number): void;
}>();

const router = useRouter();
const tokenStore = useTokenStore();

function navigateToDeployer(deployerAddress: string) {
  if (!deployerAddress) return;
  router.push(profilePath(deployerAddress));
}
</script>
