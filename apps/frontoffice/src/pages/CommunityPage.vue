<template>
  <div class="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10 space-y-5">
    <div>
      <h1 class="text-display font-extrabold tracking-tight text-foreground">
        {{ t('community') }}
      </h1>
      <p class="text-sm text-muted-foreground mt-1">{{ t('communitySubtitle') }}</p>
    </div>

    <div class="flex items-center gap-1 rounded-xl border border-border bg-black p-1 w-fit">
      <RouterLink
        v-for="item in tabs"
        :key="item.key"
        :to="item.to"
        class="px-4 h-8 inline-flex items-center rounded-lg text-sm font-medium transition"
        :class="
          tab === item.key
            ? 'bg-foreground text-background font-semibold'
            : 'text-muted-foreground hover:text-foreground'
        "
      >
        {{ t(item.label) }}
      </RouterLink>
    </div>

    <p class="text-xs text-muted-foreground rounded-xl border border-border px-3 py-2">
      {{ t('communityRules') }}
    </p>

    <CommunityChat
      v-if="tab === 'chat'"
      :wallet="wallet"
      :moderator="viewer?.moderator ?? false"
      :muted-until="viewer?.mutedUntil ?? null"
      :signed-in="viewer !== null"
      @posted="refresh()"
      @connect="connectWallet()"
    />
    <CommunityTopics
      v-else
      :wallet="wallet"
      :signed-in="viewer !== null"
      @posted="refresh()"
      @connect="connectWallet()"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import CommunityChat from '@/components/community/CommunityChat.vue';
import CommunityTopics from '@/components/community/CommunityTopics.vue';
import { useCommunityViewer } from '@/composables/useCommunity';
import { useWallet } from '@/composables/useWallet';
import { useI18n } from '@/lib/i18n';

const { t } = useI18n();
const route = useRoute();
const { account, connectWallet } = useWallet();
const wallet = computed(() => account.value ?? undefined);
const { viewer, refresh } = useCommunityViewer(wallet);

/** /community is the chat; /community?tab=discussions the board. */
const tab = computed(() => (route.query.tab === 'discussions' ? 'discussions' : 'chat'));
const tabs = [
  { key: 'chat', label: 'communityChat', to: '/community' },
  { key: 'discussions', label: 'communityDiscussions', to: '/community?tab=discussions' },
] as const;
</script>
