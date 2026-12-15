<template>
  <section class="space-y-3">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="text-lg font-bold text-foreground tracking-tight">
          {{ t('leaderboardTitle') }}
        </h2>
        <p class="text-xs text-muted-foreground">{{ t('leaderboardSubtitle') }}</p>
      </div>
      <div class="flex items-center gap-1 rounded-lg border border-border p-0.5">
        <button
          v-for="p in periods"
          :key="p.value"
          type="button"
          class="h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors"
          :class="
            period === p.value
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:text-foreground'
          "
          @click="period = p.value"
        >
          {{ p.label }}
        </button>
      </div>
    </div>

    <div class="flex items-center gap-1 border-b border-border">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        type="button"
        class="h-9 px-3 text-sm font-semibold cursor-pointer border-b-2 -mb-px transition-colors"
        :class="
          active === tab.value
            ? 'border-primary text-foreground'
            : 'border-transparent text-muted-foreground hover:text-foreground'
        "
        @click="active = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <p v-if="!loading && rows.length === 0" class="text-sm text-muted-foreground py-6 text-center">
      {{ t('leaderboardEmpty') }}
    </p>
    <ol v-else class="divide-y divide-border rounded-xl border border-border">
      <li v-for="(row, i) in rows" :key="row.wallet" class="flex items-center gap-3 px-3 py-2.5">
        <span class="w-6 text-sm font-bold tabular-nums text-muted-foreground">{{ i + 1 }}</span>
        <Jazzicon :address="row.wallet" :size="24" class="rounded-full shrink-0" />
        <RouterLink
          :to="userIdentity(row.wallet).path"
          class="text-sm font-medium text-foreground truncate min-w-0 flex-1 hover:underline underline-offset-2"
        >
          {{ userIdentity(row.wallet).label }}
        </RouterLink>
        <span class="text-xs text-muted-foreground tabular-nums shrink-0">{{
          countLabel(row.count)
        }}</span>
        <span class="text-sm font-semibold tabular-nums text-foreground shrink-0 w-24 text-right">
          {{ active === 'referrers' ? row.value : formatCompactUsd(row.value) }}
        </span>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { apiFetch } from '@/lib/api-client';
import { useI18n } from '@/lib/i18n';
import { formatCompactUsd } from '@/lib/utils';
import { userIdentity } from '@/composables/useProfiles';
import { Jazzicon } from '@/components/ui/avatar';

interface Entry {
  wallet: string;
  value: number;
  count: number;
}
interface Leaderboard {
  traders: Entry[];
  creators: Entry[];
  referrers: Entry[];
}

/** Top traders, creators and referrers on goton this week or month (team wallets excluded). */
const { t } = useI18n();
const period = ref<'7d' | '30d'>('7d');
const active = ref<'traders' | 'creators' | 'referrers'>('traders');
const board = ref<Leaderboard | null>(null);
const loading = ref(true);

const periods = computed(() => [
  { value: '7d' as const, label: t('leaderboard7d') },
  { value: '30d' as const, label: t('leaderboard30d') },
]);
const tabs = computed(() => [
  { value: 'traders' as const, label: t('leaderboardTraders') },
  { value: 'creators' as const, label: t('leaderboardCreators') },
  { value: 'referrers' as const, label: t('leaderboardReferrers') },
]);
const rows = computed(() => board.value?.[active.value] ?? []);

function countLabel(count: number): string {
  if (active.value === 'traders') return t('leaderboardTrades', { count: String(count) });
  if (active.value === 'creators') return t('leaderboardTokens', { count: String(count) });
  return '';
}

async function load() {
  loading.value = true;
  try {
    const res = await apiFetch<{ success: boolean; data: Leaderboard }>(
      `/api/leaderboard?period=${period.value}`,
    );
    board.value = res.success ? res.data : null;
  } catch {
    board.value = null;
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(period, load);
</script>
