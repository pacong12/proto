<script setup lang="ts">
/**
 * Live preview of the coin being created, as it will look on the launchpad: logo, name and
 * ticker, network, description, socials, tax and where it goes, and the opening buy. Every field
 * follows the form as it is typed; empty ones show a placeholder so the layout never jumps.
 */
import { computed } from 'vue';
import { AnimatePresence, motion } from 'motion-v';
import { Globe, Send } from 'lucide-vue-next';
import type { RevenueSplit } from '@goton/math-sdk';
import type { NetworkConfig } from '@goton/shared-types';
import TiltCard from '@/components/fx/TiltCard.vue';
import { getChainIcon } from '@/lib/utils';

const props = defineProps<{
  name: string;
  symbol: string;
  description: string;
  image: string;
  website: string;
  twitter: string;
  telegram: string;
  network: NetworkConfig;
  inPool: boolean;
  buyTax: string;
  sellTax: string;
  revenueSplit: RevenueSplit;
  initialBuy: number;
  currencySymbol: string;
  quoteIcon: string;
  vesting: boolean;
}>();

const displayName = computed(() => props.name.trim() || 'Your coin');
const displaySymbol = computed(() => props.symbol.trim().toUpperCase() || 'TICKER');
const initials = computed(() => (props.symbol.trim() || props.name.trim() || '?').slice(0, 3));

const buy = computed(() => parseFloat(props.buyTax || '0') || 0);
const sell = computed(() => parseFloat(props.sellTax || '0') || 0);
const hasTax = computed(() => buy.value > 0 || sell.value > 0);

const SPLIT_META: Record<keyof RevenueSplit, { label: string; color: string }> = {
  creator: { label: 'Creator', color: '#e7239f' },
  holders: { label: 'Holders', color: '#0ea5e9' },
  buyback: { label: 'Buyback', color: '#f59e0b' },
  growth: { label: 'Growth', color: '#a855f7' },
};
const splitParts = computed(() =>
  (Object.keys(SPLIT_META) as (keyof RevenueSplit)[])
    .map((key) => ({ key, share: Number(props.revenueSplit[key] || 0), ...SPLIT_META[key] }))
    .filter((p) => p.share > 0),
);

const socials = computed(() =>
  [
    { key: 'x', on: Boolean(props.twitter.trim()) },
    { key: 'telegram', on: Boolean(props.telegram.trim()) },
    { key: 'web', on: Boolean(props.website.trim()) },
  ].filter((s) => s.on),
);
</script>

<template>
  <div>
    <TiltCard :max="5">
      <div
        class="preview-card relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-xl"
      >
        <!-- Logo, name and ticker -->
        <div class="flex items-center gap-4 min-w-0">
          <div
            class="relative h-24 w-24 shrink-0 overflow-hidden rounded-3xl ring-1 ring-border bg-muted flex items-center justify-center"
          >
            <AnimatePresence>
              <motion.img
                v-if="image"
                :key="image"
                :src="image"
                alt=""
                class="absolute inset-0 h-full w-full object-cover"
                :initial="{ opacity: 0, scale: 1.08 }"
                :animate="{ opacity: 1, scale: 1 }"
                :exit="{ opacity: 0 }"
                :transition="{ duration: 0.3 }"
              />
            </AnimatePresence>
            <span v-if="!image" class="text-lg font-bold uppercase text-muted-foreground">{{
              initials
            }}</span>
            <img
              :src="getChainIcon(network)"
              :alt="network.name"
              class="absolute bottom-1 right-1 h-6 w-6 rounded-full border-2 border-card bg-card"
            />
          </div>
          <div class="min-w-0">
            <p
              class="text-xl font-bold leading-tight truncate"
              :class="name.trim() ? 'text-foreground' : 'text-muted-foreground/60'"
            >
              {{ displayName }}
            </p>
            <div class="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <span
                class="rounded-md bg-muted px-1.5 py-px font-semibold"
                :class="symbol.trim() ? 'text-foreground' : 'text-muted-foreground/60'"
                >${{ displaySymbol }}</span
              >
            </div>
          </div>
        </div>

        <!-- Description -->
        <p
          class="mt-4 text-sm leading-relaxed line-clamp-3 min-h-[3.75rem]"
          :class="description.trim() ? 'text-muted-foreground' : 'text-muted-foreground/50 italic'"
        >
          {{ description.trim() || 'Tell people what your coin is about.' }}
        </p>

        <!-- Socials -->
        <div v-if="socials.length" class="mt-3 flex items-center gap-1.5">
          <span
            v-for="s in socials"
            :key="s.key"
            class="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border text-muted-foreground"
          >
            <svg v-if="s.key === 'x'" class="h-3 w-3 fill-current" viewBox="0 0 24 24">
              <path
                d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
              />
            </svg>
            <Send v-else-if="s.key === 'telegram'" class="h-3.5 w-3.5" />
            <Globe v-else class="h-3.5 w-3.5" />
          </span>
        </div>

        <!-- Market facts -->
        <dl class="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
          <div>
            <dt class="text-[11px] uppercase tracking-wider text-muted-foreground">Launch</dt>
            <dd class="mt-0.5 font-semibold text-foreground">
              {{ inPool ? 'Uniswap v4 pool' : 'Bonding curve' }}
            </dd>
          </div>
          <div class="text-right">
            <dt class="text-[11px] uppercase tracking-wider text-muted-foreground">Tax</dt>
            <dd class="mt-0.5 font-semibold tabular-nums text-foreground">
              {{ hasTax ? `${buy}% / ${sell}%` : 'None' }}
            </dd>
          </div>
          <div class="col-span-2">
            <dt class="text-[11px] uppercase tracking-wider text-muted-foreground">
              Your opening buy
            </dt>
            <dd class="mt-0.5 flex items-center gap-1.5 font-semibold tabular-nums text-foreground">
              <img :src="quoteIcon" alt="" class="h-4 w-4 rounded-full" />
              {{ initialBuy > 0 ? `${initialBuy} ${currencySymbol}` : 'None' }}
              <span v-if="vesting && initialBuy > 0" class="text-xs font-medium text-sky-500"
                >· vested</span
              >
            </dd>
          </div>
        </dl>

        <!-- Where the tax goes -->
        <div v-if="hasTax && splitParts.length" class="mt-4 space-y-2">
          <div class="flex h-2 overflow-hidden rounded-full bg-muted">
            <motion.div
              v-for="part in splitParts"
              :key="part.key"
              class="h-full"
              :style="{ backgroundColor: part.color }"
              :animate="{ width: `${part.share}%` }"
              :transition="{ type: 'spring', stiffness: 160, damping: 22 }"
            />
          </div>
          <div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span v-for="part in splitParts" :key="part.key" class="flex items-center gap-1.5">
              <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: part.color }" />
              {{ part.label }} {{ part.share }}%
            </span>
          </div>
        </div>

        <!-- Curve or pool status, as on the list -->
        <div class="mt-4 space-y-1.5">
          <div class="flex justify-between text-xs text-muted-foreground">
            <span>{{ inPool ? 'Trading from block one' : 'On curve' }}</span>
            <span class="tabular-nums">{{ inPool ? 'Liquidity locked' : '0%' }}</span>
          </div>
          <div class="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              class="preview-fill h-full rounded-full"
              :style="{ width: inPool ? '100%' : '3%' }"
            />
          </div>
        </div>
      </div>
    </TiltCard>
  </div>
</template>

<style scoped>
.preview-card::before {
  content: '';
  position: absolute;
  inset: -40% -20% auto auto;
  width: 70%;
  height: 80%;
  border-radius: 9999px;
  background: radial-gradient(closest-side, rgba(231, 35, 159, 0.18), transparent);
  pointer-events: none;
}
.preview-fill {
  background: linear-gradient(90deg, #e7239f, #b05cff);
}
</style>
