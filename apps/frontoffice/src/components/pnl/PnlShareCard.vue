<template>
  <div class="space-y-4">
    <!-- The card tilts toward the pointer and a light sweeps across it, like a trading card -->
    <TiltCard :max="6">
      <motion.div
        class="pnl-card relative w-full aspect-[1200/630] rounded-2xl border border-border overflow-hidden bg-muted shadow-[0_20px_60px_-20px_rgba(231,35,159,0.45)]"
        :initial="{ opacity: 0, y: 12, scale: 0.98 }"
        :animate="{ opacity: 1, y: 0, scale: 1 }"
        :transition="{ type: 'spring', stiffness: 220, damping: 24 }"
      >
        <p
          v-if="notFound"
          class="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground"
        >
          {{ t('pnlNoPosition') }}
        </p>
        <template v-else-if="share">
          <Skeleton v-if="!imageLoaded" class="absolute inset-0 rounded-none" />
          <img
            :src="cardUrl"
            :alt="t('pnlCardAlt', { name: share.traderName })"
            width="1200"
            height="630"
            class="w-full h-full object-cover transition-opacity duration-500"
            :class="imageLoaded ? 'opacity-100' : 'opacity-0'"
            @load="imageLoaded = true"
          />
          <span class="pnl-shine" aria-hidden="true" />
        </template>
        <Skeleton v-else class="absolute inset-0 rounded-none" />
      </motion.div>
    </TiltCard>

    <dl
      v-if="details && share"
      class="grid grid-cols-2 sm:grid-cols-3 gap-px rounded-xl border border-border overflow-hidden bg-border text-xs"
    >
      <div
        v-for="(row, i) in rows"
        :key="row.label"
        class="bg-card p-3 space-y-1"
        :class="{ 'col-span-2 sm:col-span-3': i === 0 }"
      >
        <dt class="text-muted-foreground">{{ row.label }}</dt>
        <dd class="font-bold text-sm" :class="row.tone">{{ row.value }}</dd>
      </div>
    </dl>

    <div v-if="share" class="space-y-2">
      <!-- Posting is the main action; the rest sit below it -->
      <motion.button
        type="button"
        class="x-btn w-full h-11 inline-flex items-center justify-center gap-2 rounded-full text-sm font-bold text-white cursor-pointer"
        :while-hover="{ scale: 1.015 }"
        :while-press="{ scale: 0.97 }"
        @click="postOnX"
      >
        <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
          />
        </svg>
        {{ t('pnlPostOnX') }}
      </motion.button>
      <div class="grid grid-cols-3 gap-2">
        <motion.button
          v-for="action in actions"
          :key="action.key"
          type="button"
          class="h-10 inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted hover:border-[#e7239f]/40 transition-colors cursor-pointer"
          :while-press="{ scale: 0.95 }"
          @click="action.run"
        >
          <component :is="action.icon" class="w-3.5 h-3.5" />
          <span class="truncate">{{ action.label }}</span>
        </motion.button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue';
import type { PnlShare } from '@goton/shared-types';
import { Download, Image as ImageIcon, Link2 } from 'lucide-vue-next';
import { motion } from 'motion-v';
import TiltCard from '@/components/fx/TiltCard.vue';
import { useI18n } from '@/lib/i18n';
import { formatCompactUsd, formatMarketCap } from '@/lib/utils';
import { formatSignedPercent, formatSignedUsd, usePnlShare } from '@/composables/usePnlShare';
import { Skeleton } from '@/components/ui/skeleton';

const props = defineProps<{
  wallet?: string;
  token?: string;
  /** Also list the figures behind the card. */
  details?: boolean;
}>();

const { t } = useI18n();
const { share, notFound, cardUrl, saveImage, copyImage, copyLink, postOnX } = usePnlShare(
  toRef(props, 'wallet'),
  toRef(props, 'token'),
);
const emit = defineEmits<{ (e: 'loaded', share: PnlShare | null): void }>();
watch(share, (value) => emit('loaded', value));

const imageLoaded = ref(false);

const actions = computed(() => [
  { key: 'save', label: t('pnlSaveImage'), icon: Download, run: saveImage },
  { key: 'copy', label: t('pnlCopyImage'), icon: ImageIcon, run: copyImage },
  { key: 'link', label: t('pnlCopyLink'), icon: Link2, run: copyLink },
]);
watch(cardUrl, () => (imageLoaded.value = false));

/** Red or green by the sign shown, so an amount that rounds to zero stays neutral. */
const tone = (value: number) => {
  const sign = formatSignedUsd(value)[0];
  return sign === '-' ? 'text-rose-500' : sign === '+' ? 'text-emerald-500' : 'text-foreground';
};

const rows = computed(() => {
  const pnl = share.value?.pnl;
  if (!pnl) return [];
  return [
    {
      label: t('pnlTotal'),
      value: `${formatSignedUsd(pnl.totalUsd)} ${formatSignedPercent(pnl.percent)}`,
      tone: tone(pnl.totalUsd),
    },
    {
      label: t('pnlRealized'),
      value: formatSignedUsd(pnl.realizedUsd),
      tone: tone(pnl.realizedUsd),
    },
    {
      label: t('pnlUnrealized'),
      value: formatSignedUsd(pnl.unrealizedUsd),
      tone: tone(pnl.unrealizedUsd),
    },
    { label: t('pnlInvested'), value: formatCompactUsd(pnl.investedUsd), tone: '' },
    { label: t('pnlAverageEntry'), value: formatMarketCap(pnl.avgEntryMarketCapUsd), tone: '' },
    pnl.status === 'sold'
      ? { label: t('pnlAverageExit'), value: formatMarketCap(pnl.avgExitMarketCapUsd), tone: '' }
      : { label: t('pnlMarketCap'), value: formatMarketCap(pnl.marketCapUsd), tone: '' },
    {
      label: t('pnlTrades'),
      value: t('pnlBuysSells', { buys: String(pnl.buys), sells: String(pnl.sells) }),
      tone: '',
    },
  ];
});
</script>

<style scoped>
/* A diagonal light that sweeps across the card when the pointer is on it */
.pnl-shine {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    115deg,
    transparent 30%,
    rgba(255, 255, 255, 0.18) 45%,
    transparent 60%
  );
  transform: translateX(-120%);
}
.pnl-card:hover .pnl-shine {
  transition: transform 0.9s ease;
  transform: translateX(120%);
}
.x-btn {
  background: linear-gradient(100deg, #111 0%, #e7239f 140%);
  box-shadow: 0 10px 30px -12px rgba(231, 35, 159, 0.7);
}
:global(.dark) .x-btn {
  background: linear-gradient(100deg, #000 0%, #e7239f 140%);
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.12) inset,
    0 10px 30px -12px rgba(231, 35, 159, 0.7);
}
@media (prefers-reduced-motion: reduce) {
  .pnl-card:hover .pnl-shine {
    transition: none;
  }
}
</style>
