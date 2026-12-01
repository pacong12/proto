<template>
  <path
    :d="d"
    fill="none"
    stroke="currentColor"
    vector-effect="non-scaling-stroke"
    stroke-linecap="round"
    :stroke-width="width"
    :stroke-dasharray="active ? '6 10' : undefined"
    :class="active ? 'motion-dash-flow' : 'opacity-30'"
  />
</template>

<script setup lang="ts">
/**
 * One SVG path whose dashes flow along it while `active` (a still, faint line otherwise). Place it
 * inside an <svg>; it strokes with currentColor.
 */
withDefaults(defineProps<{ d: string; active?: boolean; width?: number }>(), {
  active: true,
  width: 1.5,
});
</script>
