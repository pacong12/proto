<template>
  <span class="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
    <span class="motion-pulse-ring absolute inset-0 rounded-full" :class="colorClass" />
    <span class="relative inline-flex h-2 w-2 rounded-full bg-current" :class="colorClass" />
  </span>
</template>

<script setup lang="ts">
/** A small dot with an expanding ring: marks something as live. Colored with a text-* class. */
withDefaults(defineProps<{ colorClass?: string }>(), { colorClass: 'text-bullish' });
</script>
