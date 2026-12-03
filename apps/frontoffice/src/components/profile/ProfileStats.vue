<template>
  <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
    <!-- Tiles rise in a stagger and glow around the pointer, as on Analytics -->
    <motion.div
      v-for="(stat, i) in stats"
      :key="stat.key"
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
              {{ stat.label }}
            </p>
            <span
              class="stat-icon inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              :class="stat.tint"
            >
              <component :is="stat.icon" class="w-4 h-4" />
            </span>
          </div>
          <div class="space-y-0.5">
            <p
              v-for="value in stat.values"
              :key="value"
              class="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground tabular-nums"
            >
              {{ typeof value === 'number' ? `${value.toLocaleString()}${stat.suffix}` : value }}
            </p>
          </div>
          <p class="text-xs text-muted-foreground leading-snug mt-auto">{{ stat.caption }}</p>
        </div>
      </SpotlightCard>
    </motion.div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { motion } from 'motion-v';
import { Coins, Rocket, PieChart, Activity } from 'lucide-vue-next';
import { useI18n } from '@/lib/i18n';
import SpotlightCard from '@/components/fx/SpotlightCard.vue';

const { t } = useI18n();

const props = defineProps<{
  /** One formatted amount per currency. */
  claimableTotals: string[];
  createdTokensCount: number;
  isOwnProfile: boolean;
  activePositionsCount: number;
  totalTradesCount: number;
  /** The profile loads a limited page of trades, so the count is only a lower bound. */
  totalTradesCapped?: boolean;
}>();

const stats = computed(() => [
  {
    key: 'fees',
    label: t('claimableFees'),
    values: props.claimableTotals as Array<string | number>,
    caption: t('lockerFees'),
    icon: Coins,
    tint: 'bg-amber-500/12 text-amber-500',
    suffix: '',
  },
  {
    key: 'created',
    label: t('createdTokens'),
    values: [props.createdTokensCount],
    caption: props.isOwnProfile ? t('deployedByYou') : t('deployedByCreator'),
    icon: Rocket,
    tint: 'bg-[#e7239f]/12 text-[#e7239f]',
    suffix: '',
  },
  {
    key: 'positions',
    label: t('activePositions'),
    values: [props.activePositionsCount],
    caption: t('tokensHeld'),
    icon: PieChart,
    tint: 'bg-sky-500/12 text-sky-500',
    suffix: '',
  },
  {
    key: 'trades',
    label: t('totalTrades'),
    values: [props.totalTradesCount],
    caption: t('buysAndSellsRecorded'),
    icon: Activity,
    tint: 'bg-emerald-500/12 text-emerald-500',
    suffix: props.totalTradesCapped ? '+' : '',
  },
]);
</script>

<style scoped>
.stat-icon {
  transition: transform 0.3s ease;
}
.spotlight:hover .stat-icon {
  transform: rotate(-8deg) scale(1.1);
}
</style>
