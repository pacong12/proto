<template>
  <span
    v-if="status === 'main' || status === 'community'"
    class="inline-flex items-center gap-1 rounded-md px-1.5 h-5 text-xs font-semibold shrink-0"
    :class="
      status === 'main'
        ? 'bg-primary text-primary-foreground'
        : 'border border-border text-muted-foreground'
    "
    :title="status === 'main' ? t('officialTokenHint') : t('communityTokenHint')"
  >
    <BadgeCheck class="w-3 h-3" />
    {{ status === 'main' ? t('officialToken') : t('communityToken') }}
  </span>
  <span
    v-else-if="status === 'impostor'"
    class="inline-flex items-center gap-1 rounded-md px-1.5 h-5 text-xs font-semibold shrink-0 bg-amber-500/15 text-amber-600 dark:text-amber-400"
    :title="t('notOfficialTokenHint')"
  >
    <TriangleAlert class="w-3 h-3" />
    {{ t('notOfficialToken') }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { BadgeCheck, TriangleAlert } from 'lucide-vue-next';
import { useI18n } from '@/lib/i18n';
import { officialTokenStatus } from '@/lib/official-token';

/** Marks goton's own $GOTON and warns on other tokens that use the GOTON name or ticker. */
const props = defineProps<{ token: { address: string; name?: string; symbol?: string } }>();
const { t } = useI18n();
const status = computed(() => officialTokenStatus(props.token));
</script>
