<template>
  <div class="relative">
    <!-- Landing header: the app navbar is hidden on this page; "Launch App" leads into it. -->
    <header class="sticky top-0 z-40 backdrop-blur-md bg-background/70 border-b border-border/60">
      <div class="max-w-7xl mx-auto h-16 px-4 flex items-center justify-between gap-4">
        <RouterLink to="/" class="flex items-center gap-2.5 shrink-0" aria-label="goton home">
          <img
            src="/logo-pink.svg"
            alt=""
            class="w-7 h-7 select-none pointer-events-none"
            draggable="false"
            @contextmenu.prevent
          />
          <span class="text-xl font-bold tracking-tight text-foreground">goton</span>
        </RouterLink>
        <nav class="hidden md:flex items-center gap-7 text-sm text-muted-foreground">
          <a href="#how" class="nav-link">How it works</a>
          <a href="#fees" class="nav-link">Fees</a>
          <a href="#safety" class="nav-link">Safety</a>
          <a href="#tools" class="nav-link">Tools</a>
          <a :href="docsUrl" target="_blank" rel="noopener noreferrer" class="nav-link">Docs</a>
        </nav>
        <div class="flex items-center gap-2">
          <ThemeToggle />
          <RouterLink
            to="/launchpad"
            :class="cn(buttonVariants(), 'press rounded-full h-9 px-4 gap-1.5')"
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
            <h1
              class="motion-rise text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-[-0.04em] leading-[0.95] text-foreground"
              :style="{ '--i': 0 }"
            >
              Launch a coin.<br />
              <span class="text-muted-foreground">Lock the liquidity.</span><br />
              Share the fees.
            </h1>

            <p
              class="motion-rise max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed"
              :style="{ '--i': 2 }"
            >
              goton is a non-custodial launchpad for fixed-supply tokens on
              {{ chainNames }}. Every launch gets liquidity that no one can ever pull, sniper bots
              pay their way out in the first seconds, and every trade shares its fees with the
              creator and, if they choose, the holders.
            </p>

            <div class="motion-rise flex flex-wrap items-center gap-3" :style="{ '--i': 4 }">
              <RouterLink
                to="/launchpad"
                :class="
                  cn(
                    buttonVariants({ size: 'lg' }),
                    'press rounded-full h-12 pl-6 pr-2 gap-3 text-base',
                  )
                "
              >
                Launch App
                <span
                  class="arrow-chip inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground text-primary"
                >
                  <ArrowRight class="w-4 h-4" />
                </span>
              </RouterLink>
              <RouterLink
                to="/launchpad/create"
                :class="
                  cn(
                    buttonVariants({ variant: 'outline', size: 'lg' }),
                    'press rounded-full h-12 px-6 text-base bg-background/60 backdrop-blur',
                  )
                "
              >
                Create a token
              </RouterLink>
            </div>

            <ul
              class="motion-rise flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm font-medium text-muted-foreground"
              :style="{ '--i': 6 }"
            >
              <li v-for="chip in heroChips" :key="chip" class="flex items-center gap-2">
                <Check class="w-4 h-4 text-[#E7239F]" />
                {{ chip }}
              </li>
            </ul>
          </div>

          <!-- Floating coins (desktop) -->
          <div class="relative hidden lg:block h-[460px]" aria-hidden="true">
            <div class="coin-in absolute right-[8%] top-0" :style="{ '--d': '300ms' }">
              <GotonCoin :size="230" :rest-x="16" :rest-y="-28" />
            </div>
            <div class="coin-in absolute left-[10%] bottom-2" :style="{ '--d': '500ms' }">
              <GotonCoin :size="150" :depth="0.6" :rest-x="24" :rest-y="20" :phase="1.8" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- The protocol in four numbers -->
    <section class="max-w-7xl mx-auto px-4 pt-10">
      <dl class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          v-for="(fact, i) in facts"
          :key="fact.label"
          v-reveal="i * 80"
          class="fact rounded-2xl border border-border/60 bg-card/60 p-5"
        >
          <dt class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {{ fact.label }}
          </dt>
          <dd class="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            {{ fact.value }}
          </dd>
          <p class="mt-1 text-xs text-muted-foreground leading-relaxed">{{ fact.note }}</p>
        </div>
      </dl>
    </section>

    <!-- How it works -->
    <section id="how" class="max-w-7xl mx-auto px-4 pt-24 sm:pt-32 scroll-mt-20">
      <div v-reveal class="max-w-2xl space-y-3">
        <p class="eyebrow">How it works</p>
        <h2 class="section-title">From idea to market in two minutes.</h2>
        <p class="text-muted-foreground leading-relaxed">
          No code and no listing process. A wallet and a little gas is all it takes.
        </p>
      </div>
      <ol class="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <li v-for="(step, i) in steps" :key="step.title" v-reveal="(i + 1) * 90">
          <SpotlightCard class="step h-full p-7">
            <span class="text-5xl font-black tracking-tighter text-muted-foreground/30 tabular-nums"
              >0{{ i + 1 }}</span
            >
            <h3 class="mt-6 text-lg font-bold text-foreground">{{ step.title }}</h3>
            <p class="mt-2 text-sm text-muted-foreground leading-relaxed">{{ step.body }}</p>
          </SpotlightCard>
        </li>
      </ol>
    </section>

    <!-- Networks -->
    <section id="networks" class="max-w-7xl mx-auto px-4 pt-24 sm:pt-32 scroll-mt-20">
      <div v-reveal class="max-w-2xl space-y-3">
        <p class="eyebrow">Networks</p>
        <h2 class="section-title">
          One launchpad, {{ chains.length === 1 ? 'one chain' : `${chains.length} chains` }}.
        </h2>
        <p class="text-muted-foreground leading-relaxed">
          Pick where your coin lives. Each network keeps its own native currency for fees and
          liquidity.
        </p>
      </div>
      <div class="mt-10 grid gap-4" :class="chainGridCols">
        <div
          v-for="(net, i) in chains"
          :key="net.chainId"
          v-reveal="(i + 1) * 90"
          class="net-card relative"
        >
          <SpotlightCard class="h-full p-6">
            <div class="pr-24">
              <h3 class="font-bold text-lg text-foreground">{{ net.name }}</h3>
              <p class="text-xs text-muted-foreground">Chain {{ net.chainId }}</p>
            </div>
            <p class="mt-5 pr-20 text-sm text-muted-foreground leading-relaxed">
              {{
                isInPool(net)
                  ? `No curve: the full supply sits in a locked Uniswap v4 pool paired with ${net.nativeCurrency.symbol} from the first block, and graduates in place as its market cap grows.`
                  : `Starts on a bonding curve priced in ${net.nativeCurrency.symbol}. Once the curve fills, anyone can graduate it into a Uniswap v4 pool whose liquidity is locked for good.`
              }}
            </p>
            <p
              class="mt-5 inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground"
            >
              {{ isInPool(net) ? 'In-pool launch' : 'Bonding curve' }}
            </p>
          </SpotlightCard>
          <!-- The network's coin rests in the card and jumps out over its edge on hover. -->
          <div class="net-coin absolute right-5 top-5 z-20 pointer-events-none" aria-hidden="true">
            <GotonCoin
              :size="78"
              :src="getChainIcon(net)"
              round
              :logo-scale="0.64"
              :depth="0.5"
              :rest-x="10"
              :rest-y="-16"
              :phase="i * 0.8"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- Where the fees go -->
    <section id="fees" class="max-w-7xl mx-auto px-4 pt-24 sm:pt-32 scroll-mt-20">
      <div class="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] items-center">
        <div v-reveal class="space-y-3">
          <p class="eyebrow">Fees</p>
          <h2 class="section-title">Most of every fee goes back to the coin.</h2>
          <p class="text-muted-foreground leading-relaxed">
            Each token has its own on-chain fee splitter. The protocol keeps 20 to 30 percent,
            capped in the contracts. The rest is the creator's share, and the creator decides once,
            before public trading starts, how it is divided.
          </p>
          <a
            :href="docPage('protocol/fees-and-burns')"
            target="_blank"
            rel="noopener noreferrer"
            class="doc-link"
          >
            Read how fees and burns work
            <ArrowUpRight class="w-4 h-4" />
          </a>
        </div>

        <SpotlightCard v-reveal="120" class="p-6 sm:p-8">
          <!-- Protocol share vs creator share -->
          <div class="flex h-4 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <span class="split-bar bg-muted-foreground/40" :style="{ '--w': '25%' }" />
            <span
              class="split-bar bg-gradient-to-r from-[#E7239F] to-[#8B5CF6]"
              :style="{ '--w': '75%', '--d': '200ms' }"
            />
          </div>
          <div class="mt-3 flex justify-between text-xs text-muted-foreground">
            <span>Protocol 20-30%</span>
            <span class="font-semibold text-foreground">Creator share 70-80%</span>
          </div>

          <ul class="mt-8 grid gap-3 sm:grid-cols-2">
            <li
              v-for="(part, i) in feeParts"
              :key="part.title"
              v-reveal="200 + i * 80"
              class="fee-part rounded-xl border border-border/60 bg-background/60 p-4"
            >
              <div class="flex items-center gap-2.5">
                <span
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg"
                  :class="part.tint"
                >
                  <component :is="part.icon" class="w-4 h-4" />
                </span>
                <h3 class="font-bold text-sm text-foreground">{{ part.title }}</h3>
              </div>
              <p class="mt-2 text-xs text-muted-foreground leading-relaxed">{{ part.body }}</p>
            </li>
          </ul>
        </SpotlightCard>
      </div>
    </section>

    <!-- Safety -->
    <section id="safety" class="max-w-7xl mx-auto px-4 pt-24 sm:pt-32 scroll-mt-20">
      <div v-reveal class="max-w-2xl space-y-3">
        <p class="eyebrow">Safety</p>
        <h2 class="section-title">Rules in the contracts, not promises.</h2>
        <p class="text-muted-foreground leading-relaxed">
          No admin key can pull liquidity, mint tokens or move a creator's fees.
        </p>
      </div>

      <div class="mt-10 grid gap-4 lg:grid-cols-3">
        <!-- Anti-snipe: the decaying fee, drawn as bars -->
        <SpotlightCard v-reveal="90" class="p-6 lg:row-span-2 flex flex-col">
          <span class="icon-tile"><Zap class="w-5 h-5" /></span>
          <h3 class="mt-5 font-bold text-foreground">Sniper bots pay, people don't</h3>
          <p class="mt-2 text-sm text-muted-foreground leading-relaxed">
            On a bonding curve, a buy in the very first second pays a 99% fee. It decays to zero
            within three seconds, then normal trading runs with no extra tax.
          </p>
          <div class="mt-auto pt-8 flex items-end gap-3 h-48" aria-label="Sniper fee by second">
            <div
              v-for="(bar, i) in sniperFee"
              :key="bar.t"
              class="flex-1 flex flex-col items-center gap-2"
            >
              <span class="text-xs font-semibold text-foreground tabular-nums">{{ bar.fee }}%</span>
              <div class="w-full flex-1 flex items-end">
                <span
                  v-reveal="300 + i * 120"
                  class="sniper-bar w-full rounded-t-lg bg-gradient-to-t from-[#E7239F] to-[#ff7ad1]"
                  :style="{ height: `${Math.max(bar.fee, 3)}%` }"
                />
              </div>
              <span class="text-[11px] text-muted-foreground">t+{{ bar.t }}s</span>
            </div>
          </div>
        </SpotlightCard>

        <SpotlightCard
          v-for="(item, i) in safety"
          :key="item.title"
          v-reveal="(i + 2) * 90"
          class="p-6"
        >
          <span class="icon-tile"><component :is="item.icon" class="w-5 h-5" /></span>
          <h3 class="mt-5 font-bold text-foreground">{{ item.title }}</h3>
          <p class="mt-2 text-sm text-muted-foreground leading-relaxed">{{ item.body }}</p>
        </SpotlightCard>
      </div>
    </section>

    <!-- Tools -->
    <section id="tools" class="max-w-7xl mx-auto px-4 pt-24 sm:pt-32 scroll-mt-20">
      <div v-reveal class="max-w-2xl space-y-3">
        <p class="eyebrow">Tools</p>
        <h2 class="section-title">Built for holders, not just launches.</h2>
      </div>
      <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <a
          v-for="(tool, i) in tools"
          :key="tool.title"
          v-reveal="((i % 3) + 1) * 80"
          :href="docPage(tool.doc)"
          target="_blank"
          rel="noopener noreferrer"
          class="tool group block"
        >
          <SpotlightCard class="h-full p-6">
            <span class="icon-tile"><component :is="tool.icon" class="w-5 h-5" /></span>
            <h3 class="mt-5 font-bold text-foreground flex items-center gap-1.5">
              {{ tool.title }}
              <ArrowUpRight
                class="w-4 h-4 text-muted-foreground opacity-0 -translate-x-1 transition group-hover:opacity-100 group-hover:translate-x-0"
              />
            </h3>
            <p class="mt-2 text-sm text-muted-foreground leading-relaxed">{{ tool.body }}</p>
          </SpotlightCard>
        </a>
      </div>
    </section>

    <!-- Closing call to action -->
    <section class="px-3 sm:px-4 pt-24 sm:pt-32">
      <div
        v-reveal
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
          <div class="flex flex-wrap justify-center gap-3">
            <RouterLink
              to="/launchpad"
              :class="
                cn(buttonVariants({ size: 'lg' }), 'press rounded-full h-12 px-7 gap-2 text-base')
              "
            >
              Launch App
              <ArrowRight class="w-4 h-4" />
            </RouterLink>
            <a
              :href="docPage('protocol/overview')"
              target="_blank"
              rel="noopener noreferrer"
              :class="
                cn(
                  buttonVariants({ variant: 'outline', size: 'lg' }),
                  'press rounded-full h-12 px-7 gap-2 text-base bg-background/60 backdrop-blur',
                )
              "
            >
              Read the docs
              <BookOpen class="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  Check,
  Flame,
  Gift,
  Handshake,
  ImageIcon,
  Lock,
  Megaphone,
  Share2,
  ShieldCheck,
  Target,
  User,
  Users,
  Zap,
} from 'lucide-vue-next';
import { CHAINS, type NetworkConfig } from '@goton/shared-types';
import { getLaunchModel } from '@goton/math-sdk';
import { buttonVariants } from '@/components/ui/button';
import ThemeToggle from '@/components/ThemeToggle.vue';
import LiquidCanvas from '@/components/fx/LiquidCanvas.vue';
import GotonCoin from '@/components/fx/GotonCoin.vue';
import SpotlightCard from '@/components/fx/SpotlightCard.vue';
import { vReveal } from '@/composables/motion';
import { cn, getChainIcon } from '@/lib/utils';
import { resolveDocsUrl } from '@/lib/site';

const docsUrl = resolveDocsUrl();
const docPage = (page: string) => `${docsUrl}/${page}`;
const chains = CHAINS;

const isInPool = (net: NetworkConfig) => getLaunchModel(net.chainId) === 'v4-in-pool';

/** "Robinhood Chain and Arc Network", from the enabled networks. */
const chainNames = computed(() => {
  const names = chains.map((c) => c.name);
  return names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
});

const chainGridCols = computed(() =>
  chains.length >= 3 ? 'md:grid-cols-3' : chains.length === 2 ? 'md:grid-cols-2' : '',
);

const heroChips = ['Liquidity locked forever', 'Fixed 1B supply', 'Non-custodial'];

const facts = [
  { label: 'Supply', value: '1,000,000,000', note: 'Minted once. No mint, pause or blacklist.' },
  { label: 'Liquidity', value: 'Locked', note: 'In Uniswap v4, out of reach of everyone.' },
  { label: 'Creator share', value: 'Up to 80%', note: 'Of every fee, split as the creator sets.' },
  { label: 'Anti-snipe', value: '3 seconds', note: 'From a 99% fee down to zero.' },
];

const steps = [
  {
    title: 'Connect',
    body: 'Open the app with any EVM wallet, such as MetaMask, Rabby, Coinbase Wallet or Rainbow, on a supported network.',
  },
  {
    title: 'Create',
    body: 'Name, ticker, description and logo, pinned to IPFS for you. Add your website, X and Telegram if you have them.',
  },
  {
    title: 'Set the split',
    body: 'Choose how your fee share is divided between you, your holders, buyback and burn, or a team of up to 10 wallets.',
  },
  {
    title: 'Launch',
    body: 'Buy the first tokens at the opening price and confirm. The coin is live and tradable the moment the transaction lands.',
  },
];

const feeParts = [
  {
    icon: User,
    title: 'Creator',
    body: 'Claimable from your profile at any time, in the network currency.',
    tint: 'bg-[#E7239F]/12 text-[#E7239F]',
  },
  {
    icon: Gift,
    title: 'Holders',
    body: 'Streamed to everyone holding the token, pro-rata over 24 hours.',
    tint: 'bg-emerald-500/12 text-emerald-500',
  },
  {
    icon: Flame,
    title: 'Buyback and burn',
    body: 'Bought back in the token’s own pool, within 2% of its 30-minute TWAP, and burned.',
    tint: 'bg-orange-500/12 text-orange-500',
  },
  {
    icon: Users,
    title: 'Team payouts',
    body: 'Fixed shares for up to 10 wallets in an ownerless splitter that can never change.',
    tint: 'bg-violet-500/12 text-violet-500',
  },
];

const sniperFee = [
  { t: 0, fee: 99 },
  { t: 1, fee: 25 },
  { t: 2, fee: 3 },
  { t: 3, fee: 0 },
];

const safety = [
  {
    icon: Lock,
    title: 'Liquidity that cannot be pulled',
    body: 'The pool position is created and locked at launch. No creator, admin or Goton itself can withdraw it.',
  },
  {
    icon: ShieldCheck,
    title: 'A fixed, plain token',
    body: 'Exactly one billion tokens with 18 decimals. There is no mint, pause or blacklist function to switch on later.',
  },
  {
    icon: Handshake,
    title: 'Community takeovers, on a timelock',
    body: 'A creator can hand the fee stream to a community wallet after a public 48-hour wait, then lock it for good.',
  },
  {
    icon: Target,
    title: 'Orders held without an owner',
    body: 'Limit, take-profit and stop-loss deposits sit in a contract with no admin; cancel any time for a full refund.',
  },
];

const tools = [
  {
    icon: Target,
    title: 'Limit, take profit and stop loss',
    body: 'Targets set as a market cap. Stops use a TWAP-checked price, so a quick wick does not trigger them.',
    doc: 'protocol/advanced-orders',
  },
  {
    icon: Gift,
    title: 'Dividends and vesting',
    body: 'Claim holder dividends from every token you hold, and release vested allocations, in one tab.',
    doc: 'protocol/dividends-and-vesting',
  },
  {
    icon: Award,
    title: 'Creator reputation',
    body: 'Every creator’s launches, graduation rate and top token, built from on-chain data nobody can edit.',
    doc: 'protocol/reputation',
  },
  {
    icon: Megaphone,
    title: 'Calls and feed',
    body: 'Holders post calls with their thesis and position, so you can follow who actually holds.',
    doc: 'protocol/social',
  },
  {
    icon: ImageIcon,
    title: 'PnL cards',
    body: 'A card of your profit and loss on any position, from your indexed trades. Post it on X in one tap.',
    doc: 'protocol/pnl-cards',
  },
  {
    icon: Bell,
    title: 'Price alerts',
    body: 'Get notified when a token crosses the price or market cap you set, even with the tab closed.',
    doc: 'protocol/price-alerts',
  },
  {
    icon: Share2,
    title: 'Invite friends',
    body: 'Your invite link rides along on every share, and your profile counts who joined through it.',
    doc: 'protocol/referrals',
  },
];
</script>

<style scoped>
.nav-link {
  position: relative;
  transition: color 0.2s;
}
.nav-link::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -4px;
  height: 2px;
  border-radius: 9999px;
  background: #e7239f;
  transform: scaleX(0);
  transition: transform 0.3s var(--ease-glide, ease-out);
}
.nav-link:hover {
  color: var(--foreground);
}
.nav-link:hover::after {
  transform: scaleX(1);
}
.eyebrow {
  font-size: 0.875rem;
  font-weight: 600;
  color: #e7239f;
}
.section-title {
  font-size: clamp(1.875rem, 4vw, 3rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.05;
  color: var(--foreground);
}
.doc-link {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding-top: 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--foreground);
}
.doc-link:hover {
  color: #e7239f;
}
.doc-link :deep(svg) {
  transition: transform 0.25s;
}
.doc-link:hover :deep(svg) {
  transform: translate(2px, -2px);
}
.icon-tile {
  display: inline-flex;
  width: 2.75rem;
  height: 2.75rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  background: var(--background);
  color: var(--foreground);
  transition:
    transform 0.35s var(--ease-glide, ease-out),
    color 0.2s,
    border-color 0.2s;
}
:hover > .icon-tile {
  transform: rotate(-8deg) scale(1.08);
  color: #e7239f;
  border-color: rgb(231 35 159 / 0.5);
}
/* Buttons give a little on press. */
.press {
  transition:
    transform 0.15s,
    box-shadow 0.2s;
}
.press:hover {
  transform: translateY(-1px);
}
.press:active {
  transform: scale(0.97);
}
.press:hover .arrow-chip {
  transform: translateX(3px);
}
.arrow-chip {
  transition: transform 0.25s var(--ease-glide, ease-out);
}
.fact {
  transition:
    border-color 0.25s,
    transform 0.25s,
    opacity var(--motion-slow) var(--motion-ease);
}
.fact:hover {
  border-color: rgb(231 35 159 / 0.45);
  transform: translateY(-3px);
}
.fee-part {
  transition:
    border-color 0.25s,
    transform 0.25s,
    opacity var(--motion-slow) var(--motion-ease);
}
.fee-part:hover {
  border-color: rgb(231 35 159 / 0.4);
  transform: translateY(-2px);
}
/* Network coin: tucked into the card at rest, then springs up and out past its top edge. */
.net-coin {
  transform: scale(0.82);
  transform-origin: 50% 100%;
  transition:
    transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1),
    filter 0.4s;
}
.net-card:hover .net-coin {
  transform: translate(10px, -78%) rotate(-14deg) scale(1.2);
  filter: drop-shadow(0 18px 22px rgb(0 0 0 / 0.35));
}
@media (prefers-reduced-motion: reduce) {
  .net-coin {
    transition: none;
  }
}
/* Bars grow when their card scrolls into view. */
.split-bar {
  width: 0;
  animation: grow 1.1s var(--ease-glide, ease-out) forwards;
  animation-delay: calc(400ms + var(--d, 0ms));
}
@keyframes grow {
  to {
    width: var(--w);
  }
}
.sniper-bar[data-reveal] {
  transform: scaleY(0);
  transform-origin: bottom;
}
.sniper-bar[data-reveal='shown'] {
  transform: none;
}
/* Coins pop in after the copy. */
.coin-in {
  opacity: 0;
  transform: scale(0.8);
  animation: coin-in 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  animation-delay: var(--d, 0ms);
}
@keyframes coin-in {
  to {
    opacity: 1;
    transform: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .split-bar,
  .coin-in {
    animation: none;
    opacity: 1;
    transform: none;
  }
  .split-bar {
    width: var(--w);
  }
}
</style>
