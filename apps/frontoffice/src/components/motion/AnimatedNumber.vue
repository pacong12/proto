<template>
  <span class="tabular-nums">{{ text }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCountUp } from '@/composables/motion';

/** A number that counts up to `value` (from 0 on first render) whenever it changes. */
const props = withDefaults(
  defineProps<{
    value: number;
    format?: (value: number) => string;
    duration?: number;
  }>(),
  {
    format: (value: number) => Math.round(value).toLocaleString(),
    duration: 1200,
  },
);

const current = useCountUp(() => props.value, props.duration);
const text = computed(() => props.format(current.value));
</script>
