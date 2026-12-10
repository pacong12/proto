<template>
  <div class="mx-auto w-full max-w-md px-4 py-8 sm:py-12">
    <ExternalSwapPanel :initial-token-out="initialTokenOut" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import ExternalSwapPanel from '@/components/swap/ExternalSwapPanel.vue';

const route = useRoute();
/** /swap?out=0x... preselects the token to receive. */
const initialTokenOut = computed(() =>
  typeof route.query.out === 'string' ? route.query.out : undefined,
);
</script>
