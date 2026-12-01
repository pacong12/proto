<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const props = defineProps<{
  class?: HTMLAttributes['class'];
}>();
</script>

<template>
  <!-- A light sweep across the block (motion-shimmer in motion.css) instead of a pulse. -->
  <div data-slot="skeleton" :class="cn('motion-shimmer rounded-md bg-accent', props.class)" />
</template>
