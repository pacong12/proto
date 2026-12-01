<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="10"
      stroke-width="1.5"
      pathLength="1"
      class="motion-draw"
      :style="{ '--draw-delay': '0ms' }"
    />
    <path
      d="M7.5 12.5l3 3 6-6.5"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      pathLength="1"
      class="motion-draw"
      :style="{ '--draw-delay': '320ms' }"
    />
  </svg>
</template>

<script setup lang="ts">
/** A success check that draws itself: the circle, then the tick. Strokes with currentColor. */
</script>
