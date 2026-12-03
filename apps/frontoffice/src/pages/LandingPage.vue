<template>
  <div class="relative">
    <!-- Landing header: the app navbar is hidden on this page; "Launch App" leads into it. -->
    <header class="sticky top-0 z-40 backdrop-blur-md bg-background/70 border-b border-border/60">
      <div class="max-w-7xl mx-auto h-16 px-4 flex items-center justify-between gap-4">
        <RouterLink to="/" class="flex items-center gap-2.5 shrink-0" aria-label="goton home">
          <img src="/logo-pink.svg" alt="" class="w-7 h-7" draggable="false" />
          <span class="text-xl font-bold tracking-tight text-foreground">goton</span>
        </RouterLink>
        <nav class="hidden md:flex items-center gap-7 text-sm text-muted-foreground">
          <a href="#how" class="hover:text-foreground transition">How it works</a>
          <a href="#networks" class="hover:text-foreground transition">Networks</a>
          <a href="#features" class="hover:text-foreground transition">Features</a>
          <a
            :href="docsUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-foreground transition"
            >Docs</a
          >
        </nav>
        <div class="flex items-center gap-2">
          <ThemeToggle />
          <RouterLink
            to="/launchpad"
            :class="cn(buttonVariants(), 'rounded-full h-9 px-4 gap-1.5')"
          >
            Launch App
            <ArrowRight class="w-4 h-4" />
          </RouterLink>
        </div>
      </div>
    </header>

    <!-- Hero -->
    <section class="px-3 sm:px-4 pt-3 sm:pt-4">
      <div
        class="relative isolate overflow-hidden rounded-[2rem] border border-border/60 min-h-[640px] sm:min-h-[720px] flex items-center"
      >
        <LiquidCanvas class="-z-10" :intensity="0.9" />
        <!-- Keep the copy side calm enough to read over the liquid -->
        <div
          class="absolute inset-0 -z-10 bg-gradient-to-r from-background/85 via-background/40 to-transparent"
        />

        <div
          class="max-w-7xl w-full mx-auto px-6 sm:px-10 py-16 grid lg:grid-cols-[1.1fr_0.9fr] gap-10 items-center"
        >
          <div class="space-y-7">
            <motion.h1
              v-bind="rise(0)"
              class="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-[-0.04em] leading-[0.95] text-foreground"
            >
              Launch a coin.<br />
              <span class="text-muted-foreground">Lock the liquidity.</span><br />
              Share the fees.
            </motion.h1>

            <motion.p
              v-bind="rise(1)"
              class="max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed"
            >
              goton is the non-custodial launchpad for fixed-supply tokens. Every launch gets
              liquidity that can never be pulled, and every trade shares its fees with the creator
              and, if they choose, the holders.
            </motion.p>

            <motion.div v-bind="rise(2)" class="flex flex-wrap items-center gap-3">
              <motion.div :while-hover="{ scale: 1.03 }" :while-press="{ scale: 0.97 }">
                <RouterLink
                  to="/launchpad"
                  :class="
                    cn(
                      buttonVariants({ size: 'lg' }),
                      'rounded-full h-12 pl-6 pr-2 gap-3 text-base',
                    )
                  "
                >
                  Launch App
                  <span
                    class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground text-primary"
                  >
                    <ArrowRight class="w-4 h-4" />
                  </span>
                </RouterLink>
              </motion.div>
              <RouterLink
                to="/launchpad/create"
                :class="
                  cn(
                    buttonVariants({ variant: 'outline', size: 'lg' }),
                    'rounded-full h-12 px-6 text-base bg-background/60 backdrop-blur',
                  )
                "
              >
                Create a token
              </RouterLink>
            </motion.div>

            <motion.ul
              v-bind="rise(3)"
              class="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm font-medium text-muted-foreground"
            >
              <li v-for="chip in heroChips" :key="chip" class="flex items-center gap-2">
                <Check class="w-4 h-4 text-[#E7239F]" />
                {{ chip }}
              </li>
            </motion.ul>
          </div>

          <!-- Floating coins (desktop) -->
          <div class="relative hidden lg:block h-[460px]">
            <motion.div
              class="absolute right-[8%] top-0"
              :initial="{ opacity: 0, scale: 0.8 }"
              :animate="{ opacity: 1, scale: 1 }"
              :transition="{ type: 'spring', stiffness: 90, damping: 16, delay: 0.3 }"
            >
              <GotonCoin :size="230" :rest-x="16" :rest-y="-28" />
            </motion.div>
            <motion.div
              class="absolute left-[10%] bottom-2"
              :initial="{ opacity: 0, scale: 0.8 }"
              :animate="{ opacity: 1, scale: 1 }"
              :transition="{ type: 'spring', stiffness: 90, damping: 16, delay: 0.5 }"
            >
              <GotonCoin :size="150" :depth="0.6" :rest-x="24" :rest-y="20" :phase="1.8" />
            </motion.div>
          </div>
        </div>
      </div>
    </section>

    <!-- Networks -->
    <section id="networks" class="max-w-7xl mx-auto px-4 pt-24 sm:pt-32 scroll-mt-20">
      <motion.div v-bind="reveal(0)" class="max-w-2xl space-y-3">
        <p class="text-sm font-semibold text-[#E7239F]">Networks</p>
        <h2 class="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground">
          One launchpad, {{ chains.length === 1 ? 'one chain' : `${chains.length} chains` }}.
        </h2>
        <p class="text-muted-foreground leading-relaxed">
          Pick where your coin lives. Each network keeps its own native currency for fees and
          liquidity.
        </p>
      </motion.div>
      <div class="mt-10 grid gap-4" :class="chainGridCols">
        <motion.div v-for="(net, i) in chains" :key="net.chainId" v-bind="reveal(i + 1)">
          <SpotlightCard class="h-full p-6">
            <div class="flex items-center gap-3">
              <img :src="getChainIcon(net)" :alt="net.name" class="w-10 h-10 rounded-full" />
              <div>
                <h3 class="font-bold text-foreground">{{ net.name }}</h3>
                <p class="text-xs text-muted-foreground">Chain {{ net.chainId }}</p>
              </div>
            </div>
            <p class="mt-5 text-sm text-muted-foreground leading-relaxed">
              {{
                getLaunchModel(net.chainId) === 'v4-in-pool'
                  ? `Launches straight into a locked Uniswap v4 pool paired with ${net.nativeCurrency.symbol}. No curve, trading starts at block one.`
                  : `Starts on a bonding curve, then graduates its liquidity into a locked Uniswap v4 pool. Fees in ${net.nativeCurrency.symbol}.`
              }}
            </p>
            <p
              class="mt-5 inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground"
            >
              {{
                getLaunchModel(net.chainId) === 'v4-in-pool' ? 'In-pool launch' : 'Bonding curve'
              }}
            </p>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>

    <!-- How it works -->
    <section id="how" class="max-w-7xl mx-auto px-4 pt-24 sm:pt-32 scroll-mt-20">
      <motion.div v-bind="reveal(0)" class="max-w-2xl space-y-3">
        <p class="text-sm font-semibold text-[#E7239F]">How it works</p>
        <h2 class="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground">
          From idea to market in a minute.
        </h2>
      </motion.div>
      <div class="mt-10 grid gap-4 md:grid-cols-3">
        <motion.div v-for="(step, i) in steps" :key="step.title" v-bind="reveal(i + 1)">
          <SpotlightCard class="h-full p-7">
            <span class="text-5xl font-black tracking-tighter text-muted-foreground/30 tabular-nums"
              >0{{ i + 1 }}</span
            >
            <h3 class="mt-6 text-lg font-bold text-foreground">{{ step.title }}</h3>
            <p class="mt-2 text-sm text-muted-foreground leading-relaxed">{{ step.body }}</p>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>

    <!-- Features -->
    <section id="features" class="max-w-7xl mx-auto px-4 pt-24 sm:pt-32 scroll-mt-20">
      <motion.div v-bind="reveal(0)" class="max-w-2xl space-y-3">
        <p class="text-sm font-semibold text-[#E7239F]">Features</p>
        <h2 class="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground">
          Built for holders, not just launches.
        </h2>
      </motion.div>
      <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <motion.div v-for="(f, i) in features" :key="f.title" v-bind="reveal((i % 3) + 1)">
          <SpotlightCard class="h-full p-6">
            <motion.div
              class="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-background"
              :while-hover="{ rotate: -8, scale: 1.08 }"
            >
              <component :is="f.icon" class="w-5 h-5 text-foreground" />
            </motion.div>
            <h3 class="mt-5 font-bold text-foreground">{{ f.title }}</h3>
            <p class="mt-2 text-sm text-muted-foreground leading-relaxed">{{ f.body }}</p>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>

    <!-- Closing call to action -->
    <section class="px-3 sm:px-4 pt-24 sm:pt-32">
      <motion.div
        v-bind="reveal(0)"
        class="relative isolate overflow-hidden rounded-[2rem] border border-border/60 max-w-7xl mx-auto"
      >
        <LiquidCanvas class="-z-10" :intensity="1" />
        <div class="absolute inset-0 -z-10 bg-background/30" />
        <div class="px-6 py-20 sm:py-28 text-center space-y-6">
          <h2
            class="text-4xl sm:text-6xl font-extrabold tracking-[-0.04em] text-foreground max-w-3xl mx-auto"
          >
            Your coin is one click away.
          </h2>
          <p class="text-muted-foreground max-w-xl mx-auto">
            Connect a wallet, name your coin and launch. Liquidity locks itself.
          </p>
          <motion.div
            class="inline-block"
            :while-hover="{ scale: 1.04 }"
            :while-press="{ scale: 0.97 }"
          >
            <RouterLink
              to="/launchpad"
              :class="cn(buttonVariants({ size: 'lg' }), 'rounded-full h-12 px-7 gap-2 text-base')"
            >
              Launch App
              <ArrowRight class="w-4 h-4" />
            </RouterLink>
          </motion.div>
        </div>
      </motion.div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { motion } from 'motion-v';
import { ArrowRight, Check, Coins, Gift, Lock, Megaphone, Repeat, Target } from 'lucide-vue-next';
import { CHAINS } from '@goton/shared-types';
import { getLaunchModel } from '@goton/math-sdk';
import { buttonVariants } from '@/components/ui/button';
import ThemeToggle from '@/components/ThemeToggle.vue';
import LiquidCanvas from '@/components/fx/LiquidCanvas.vue';
import GotonCoin from '@/components/fx/GotonCoin.vue';
import SpotlightCard from '@/components/fx/SpotlightCard.vue';
import { cn, getChainIcon } from '@/lib/utils';
import { resolveDocsUrl } from '@/lib/site';

const docsUrl = resolveDocsUrl();
const chains = CHAINS;

const chainGridCols = computed(() =>
  chains.length >= 3 ? 'md:grid-cols-3' : chains.length === 2 ? 'md:grid-cols-2' : '',
);

const heroChips = ['Liquidity locked forever', 'Fixed supply', 'Non-custodial'];

const steps = [
  {
    title: 'Create',
    body: 'Name it, add an image, set an optional creator tax and how it is split, and buy the first tokens at the opening price.',
  },
  {
    title: 'Trade',
    body: 'The coin is tradable the moment it is created, with live charts, holders and a feed of calls from people holding it.',
  },
  {
    title: 'Earn',
    body: 'Fees from every trade go to the creator and, if you choose, to holders as dividends or to buybacks.',
  },
];

const features = [
  {
    icon: Lock,
    title: 'Locked liquidity',
    body: 'Pool liquidity sits in Uniswap v4 and cannot be withdrawn by anyone, including the creator.',
  },
  {
    icon: Coins,
    title: 'Creator fees',
    body: 'Creators earn a share of every trade, paid in the network’s native currency.',
  },
  {
    icon: Gift,
    title: 'Holder dividends',
    body: 'Route part of the tax to holders, who claim it straight from the trade page.',
  },
  {
    icon: Repeat,
    title: 'Buybacks',
    body: 'Send part of the tax to automatic buybacks that support the price over time.',
  },
  {
    icon: Target,
    title: 'Limit orders, TP and SL',
    body: 'Set limit, take-profit and stop-loss orders and get notified when they fill.',
  },
  {
    icon: Megaphone,
    title: 'Calls and feed',
    body: 'Holders post calls with their thesis and position, so you can follow who actually holds.',
  },
];

/** Hero copy rises in on load, one line after another. */
function rise(i: number) {
  return {
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { type: 'spring', stiffness: 110, damping: 18, delay: 0.08 * i },
  };
}

/** Sections fade up once as they scroll into view. */
function reveal(i: number) {
  return {
    initial: { opacity: 0, y: 28 },
    whileInView: {
      opacity: 1,
      y: 0,
      transition: { type: 'spring', stiffness: 100, damping: 20, delay: 0.07 * i },
    },
    inViewOptions: { once: true, amount: 0.2 },
  };
}
</script>
