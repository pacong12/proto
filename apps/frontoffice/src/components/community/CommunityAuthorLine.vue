<template>
  <div class="flex items-center gap-1.5 min-w-0 text-xs">
    <RouterLink
      :to="authorPath(author)"
      class="font-semibold text-foreground hover:underline truncate"
      :title="author.address"
    >
      {{ authorLabel(author) }}
    </RouterLink>
    <span
      v-if="author.moderator"
      class="px-1.5 py-px rounded-md bg-foreground text-background text-[10px] font-bold uppercase tracking-wide"
    >
      {{ t('communityModerator') }}
    </span>
    <time class="text-muted-foreground shrink-0" :datetime="new Date(at).toISOString()">
      {{ when }}
    </time>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { CommunityAuthor } from '@goton/shared-types';
import { authorLabel, authorPath } from '@/lib/community';
import { useI18n } from '@/lib/i18n';

const props = defineProps<{ author: CommunityAuthor; at: number; timeOnly?: boolean }>();
const { t } = useI18n();

const when = computed(() => {
  const d = new Date(props.at);
  const sameDay = d.toDateString() === new Date().toDateString();
  return props.timeOnly && sameDay
    ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
});
</script>
