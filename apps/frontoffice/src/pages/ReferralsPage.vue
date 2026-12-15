<template>
  <div class="space-y-6 sm:space-y-8 max-w-5xl mx-auto font-sans">
    <!-- Header -->
    <div>
      <h1 class="text-display font-extrabold tracking-tight text-foreground">
        {{ t('referralsPageTitle') }}
      </h1>
      <p class="text-sm text-muted-foreground mt-1 leading-relaxed">
        {{ t('referralsPageSubtitle') }}
      </p>
    </div>

    <!-- Not connected -->
    <div
      v-if="!account"
      class="rounded-2xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <p class="text-sm text-muted-foreground">{{ t('referralsConnect') }}</p>
      <Button class="h-9 rounded-lg cursor-pointer" @click="openWallet">
        {{ t('connectWallet') }}
      </Button>
    </div>

    <template v-else>
      <!-- Stats -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          v-for="s in statTiles"
          :key="s.label"
          class="rounded-2xl border border-border bg-card p-4"
        >
          <div class="text-xs text-muted-foreground">{{ s.label }}</div>
          <div class="text-xl font-semibold text-foreground tabular-nums mt-1">
            <Skeleton v-if="loading" class="h-6 w-16" />
            <template v-else>{{ s.value }}</template>
          </div>
        </div>
      </div>

      <div class="grid lg:grid-cols-2 gap-4">
        <!-- Invite -->
        <section class="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h2 class="text-base font-semibold text-foreground">{{ t('referralsYourLink') }}</h2>
          <div class="flex gap-2">
            <input
              :value="link"
              readonly
              class="flex-1 min-w-0 h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              @focus="($event.target as HTMLInputElement).select()"
            />
            <Button size="sm" class="h-9 gap-1.5 rounded-lg cursor-pointer" @click="copy">
              <Check v-if="copied" class="w-4 h-4" />
              <Copy v-else class="w-4 h-4" />
              {{ copied ? t('pnlLinkCopied') : t('pnlCopyLink') }}
            </Button>
          </div>
          <div
            v-if="cardState !== 'failed'"
            class="relative w-full aspect-[1200/630] overflow-hidden rounded-lg border border-border"
          >
            <Skeleton v-if="cardState === 'loading'" class="absolute inset-0 rounded-none" />
            <img
              :key="cardUrl"
              :src="cardUrl"
              :alt="t('referralTitle')"
              width="1200"
              height="630"
              class="absolute inset-0 w-full h-full object-cover transition-opacity"
              :class="cardState === 'ready' ? 'opacity-100' : 'opacity-0'"
              @load="cardState = 'ready'"
              @error="cardState = 'failed'"
            />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant="outline"
              class="h-9 gap-1.5 cursor-pointer rounded-lg"
              :disabled="saving || cardState === 'failed'"
              @click="saveCard"
            >
              <Download class="w-4 h-4" />
              {{ t('pnlSaveImage') }}
            </Button>
            <Button
              size="sm"
              variant="outline"
              class="h-9 cursor-pointer rounded-lg"
              @click="postOnX"
            >
              {{ t('pnlPostOnX') }}
            </Button>
          </div>
        </section>

        <!-- Earnings and claim -->
        <section class="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h2 class="text-base font-semibold text-foreground">{{ t('referralsEarnings') }}</h2>
          <div v-if="rewards" class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm text-muted-foreground">{{ t('referralEarned') }}</span>
              <span class="text-lg font-semibold text-foreground tabular-nums">
                {{ formatUsd(rewards.totalRewardUsd) }}
              </span>
            </div>
            <div
              v-for="c in rewards.chains"
              :key="c.chainId"
              class="flex items-baseline justify-between gap-2 text-sm text-muted-foreground tabular-nums"
            >
              <span>{{ chainName(c.chainId) }}</span>
              <span>{{ formatQuote(c.reward) }} {{ c.quoteSymbol }}</span>
            </div>
            <p class="text-xs text-muted-foreground leading-snug pt-1">
              {{
                t('referralRate', {
                  rate: String(rewards.rateBps / 100),
                  days: String(rewards.windowDays),
                })
              }}
            </p>
          </div>
          <Skeleton v-else-if="loading" class="h-16 w-full" />

          <!-- Claims (ADR 004 phase 2): one row per chain with a published tree. -->
          <div class="rounded-xl border border-border p-4 space-y-3">
            <div class="text-sm font-semibold text-foreground">{{ t('referralsClaimable') }}</div>
            <div
              v-for="c in claims.states.value"
              :key="c.network.chainId"
              class="flex items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <div class="text-sm text-foreground tabular-nums">
                  {{ formatWei(c.claimable) }} {{ c.network.nativeCurrency.symbol }}
                </div>
                <div class="text-xs text-muted-foreground">
                  {{ c.network.name }}
                  <template v-if="c.claimed > 0n">
                    · {{ t('referralsClaimed', { amount: formatWei(c.claimed) }) }}
                  </template>
                </div>
                <div v-if="c.paused" class="text-xs text-muted-foreground">
                  {{ t('referralsClaimPaused') }}
                </div>
                <div v-else-if="c.pendingNext" class="text-xs text-muted-foreground">
                  {{ t('referralsClaimPending') }}
                </div>
              </div>
              <Button
                size="sm"
                class="h-9 rounded-lg cursor-pointer shrink-0"
                :disabled="claims.busy.value || c.paused || c.claimable === 0n"
                @click="onClaim(c)"
              >
                {{ t('referralsClaimButton') }}
              </Button>
            </div>
            <p
              v-if="!claims.states.value.length && !claims.loading.value"
              class="text-xs text-muted-foreground leading-snug"
            >
              {{ t('referralsClaimNote') }}
            </p>
            <p v-if="claims.error.value" class="text-xs text-destructive">
              {{ claims.error.value }}
            </p>
          </div>
        </section>
      </div>

      <!-- Referees -->
      <section class="rounded-2xl border border-border bg-card p-5 space-y-3">
        <h2 class="text-base font-semibold text-foreground">
          {{ t('referralsYourReferrals') }}
          <span class="text-muted-foreground tabular-nums">{{ stats.count }}</span>
        </h2>
        <p v-if="!stats.count && !loading" class="text-sm text-muted-foreground">
          {{ t('referralNone') }}
        </p>
        <ul v-else class="grid sm:grid-cols-2 gap-1">
          <li v-for="r in referees" :key="r.referee">
            <RouterLink
              :to="r.identity.path"
              class="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-muted transition"
            >
              <Jazzicon :address="r.referee" :size="22" class="rounded-full shrink-0" />
              <span class="text-sm text-foreground truncate min-w-0 flex-1">
                {{ r.identity.label }}
              </span>
              <span class="text-xs text-muted-foreground shrink-0">
                {{ formatRelativeTime(r.createdAt) }}
              </span>
            </RouterLink>
          </li>
        </ul>
        <p v-if="stats.count > referees.length" class="text-xs text-muted-foreground">
          {{ t('referralMore', { count: String(stats.count - referees.length) }) }}
        </p>
      </section>
    </template>

    <!-- Referral Race (public) -->
    <section v-if="race" class="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-base font-semibold text-foreground">{{ t('raceTitle') }}</h2>
            <span
              class="px-2 py-0.5 rounded-full text-xs font-semibold border border-border"
              :class="race.status === 'live' ? 'text-emerald-500' : 'text-muted-foreground'"
            >
              {{ statusLabel }}
            </span>
          </div>
          <p class="text-sm text-muted-foreground mt-1">
            {{ t('raceDates', { start: formatEt(race.startsAt), end: formatEt(race.endsAt) }) }}
            <template v-if="race.status === 'live'">
              · {{ t('raceDaysLeft', { days: String(daysLeft) }) }}</template
            >
          </p>
          <p class="text-sm text-muted-foreground">
            {{
              t('racePrizePool', {
                amount: formatNumber(race.totalPrize),
                symbol: race.prizeSymbol,
                count: String(race.prizes.length),
              })
            }}
          </p>
        </div>
        <div v-if="account" class="rounded-xl border border-border px-4 py-2 text-right shrink-0">
          <div class="text-xs text-muted-foreground">{{ t('referralsRaceRank') }}</div>
          <div class="text-lg font-semibold text-foreground tabular-nums">
            {{ race.you ? `#${race.you.rank}` : t('referralsNotRanked') }}
          </div>
          <div v-if="race.you" class="text-xs text-muted-foreground tabular-nums">
            {{ race.you.valid }} {{ t('raceValid').toLowerCase() }}
          </div>
        </div>
      </div>
      <p class="text-xs text-muted-foreground leading-snug">
        {{ t('raceRule', { min: String(race.minUsd) }) }}
      </p>

      <p v-if="!race.standings.length" class="text-sm text-muted-foreground">
        {{ t('raceEmpty') }}
      </p>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="text-xs text-muted-foreground text-left">
              <th class="py-2 pr-2 font-medium w-14">{{ t('raceRank') }}</th>
              <th class="py-2 pr-2 font-medium">{{ t('raceReferrer') }}</th>
              <th class="py-2 pr-2 font-medium text-right">{{ t('raceValid') }}</th>
              <th class="py-2 font-medium text-right">{{ t('racePrize') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="s in standings"
              :key="s.referrer"
              class="border-t border-border"
              :class="s.isYou ? 'bg-muted' : ''"
            >
              <td class="py-2 pr-2 tabular-nums text-muted-foreground">#{{ s.rank }}</td>
              <td class="py-2 pr-2">
                <RouterLink :to="s.identity.path" class="flex items-center gap-2 min-w-0">
                  <Jazzicon :address="s.referrer" :size="20" class="rounded-full shrink-0" />
                  <span class="truncate text-foreground">{{ s.identity.label }}</span>
                  <span v-if="s.isYou" class="text-xs text-muted-foreground shrink-0">
                    ({{ t('raceYou') }})
                  </span>
                </RouterLink>
              </td>
              <td class="py-2 pr-2 text-right tabular-nums">{{ s.valid }}</td>
              <td class="py-2 text-right tabular-nums text-muted-foreground">
                {{ s.prize ? formatNumber(s.prize) : '-' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="text-xs text-muted-foreground leading-snug">{{ t('raceProvisional') }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { Check, Copy, Download } from 'lucide-vue-next';
import { formatEther } from 'viem';
import { SUPPORTED_CHAINS } from '@goton/shared-types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Jazzicon } from '@/components/ui/avatar';
import { toast } from '@/components/ui/sonner';
import { userIdentity } from '@/composables/useProfiles';
import { useWallet } from '@/composables/useWallet';
import { useReferralClaims, type ReferralClaimState } from '@/composables/useReferralClaims';
import { API_BASE_URL } from '@/lib/api-client';
import { useI18n } from '@/lib/i18n';
import { openXIntent } from '@/lib/share-x';
import { SITE } from '@/lib/site';
import { formatRelativeTime } from '@/lib/utils';
import {
  fetchReferralRace,
  fetchReferralRewards,
  fetchReferralStats,
  referralCode,
  withReferral,
  type ReferralRace,
  type ReferralRewards,
  type ReferralStats,
} from '@/lib/referral';

/** Referrals: invite link and card, referral count, estimated earnings, claims and the race. */
const { t } = useI18n();
const { account, openWallet } = useWallet();
const claims = useReferralClaims(account);

const stats = ref<ReferralStats>({ count: 0, referees: [] });
const rewards = ref<ReferralRewards | null>(null);
const race = ref<ReferralRace | null>(null);
const loading = ref(false);
const copied = ref(false);
const saving = ref(false);
const cardState = ref<'loading' | 'ready' | 'failed'>('loading');

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});
const formatUsd = (v: number) => (v > 0 && v < 0.01 ? '<$0.01' : usd.format(v));
const formatQuote = (v: number) =>
  v === 0
    ? '0'
    : v < 0.000001
      ? '<0.000001'
      : v.toLocaleString('en-US', { maximumSignificantDigits: 4 });
const formatNumber = (v: number) => v.toLocaleString('en-US');
const formatWei = (v: bigint) => formatQuote(Number(formatEther(v)));

async function onClaim(state: ReferralClaimState) {
  const hash = await claims.claim(state);
  if (hash) {
    toast.success(t('referralsClaimDone'));
    void load();
  }
}
const chainName = (id: number) => SUPPORTED_CHAINS[id]?.name ?? String(id);
const etDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const formatEt = (ms: number) => etDate.format(new Date(ms));

const link = computed(() => (account.value ? withReferral(`${SITE.appUrl}/`, account.value) : ''));
const cardUrl = computed(() =>
  account.value
    ? `${API_BASE_URL}/api/referrals/${account.value.toLowerCase()}/card.png?v=${encodeURIComponent(referralCode(account.value) ?? '')}`
    : '',
);
watch(cardUrl, () => (cardState.value = 'loading'));

const statTiles = computed(() => [
  { label: t('referralReferred'), value: String(stats.value.count) },
  { label: t('referralsActive'), value: String(rewards.value?.activeReferees ?? 0) },
  { label: t('referralEarned'), value: formatUsd(rewards.value?.totalRewardUsd ?? 0) },
  {
    label: t('referralsRaceRank'),
    value: race.value?.you ? `#${race.value.you.rank}` : '-',
  },
]);

const referees = computed(() =>
  stats.value.referees.map((r) => ({ ...r, identity: userIdentity(r.referee) })),
);

const standings = computed(() =>
  (race.value?.standings ?? []).map((s) => ({
    ...s,
    identity: userIdentity(s.referrer),
    isYou: !!account.value && s.referrer === account.value.toLowerCase(),
  })),
);

const statusLabel = computed(() =>
  race.value?.status === 'live'
    ? t('raceLive')
    : race.value?.status === 'upcoming'
      ? t('raceUpcoming')
      : t('raceEnded'),
);
const daysLeft = computed(() =>
  race.value ? Math.max(0, Math.ceil((race.value.endsAt - Date.now()) / 86_400_000)) : 0,
);

async function load() {
  const wallet = account.value;
  loading.value = !!wallet;
  try {
    const [s, r, rc] = await Promise.all([
      wallet ? fetchReferralStats(wallet) : Promise.resolve({ count: 0, referees: [] }),
      wallet ? fetchReferralRewards(wallet) : Promise.resolve(null),
      fetchReferralRace(wallet),
    ]);
    stats.value = s;
    rewards.value = r;
    race.value = rc;
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(account, load);

async function copy() {
  try {
    await navigator.clipboard.writeText(link.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    // clipboard unavailable
  }
}

async function saveCard() {
  saving.value = true;
  try {
    const res = await fetch(cardUrl.value);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = 'goton-invite.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    toast.error(t('pnlImageFailed'));
  } finally {
    saving.value = false;
  }
}

function postOnX() {
  openXIntent('Join me on @gotonfun: launch and trade memecoins on-chain.', link.value);
}
</script>
