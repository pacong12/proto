<script setup lang="ts">
/**
 * A card whose border and surface light up around the pointer. Position is written to CSS
 * variables on pointermove, so the glow costs no Vue re-render.
 */
import { ref } from 'vue';

const el = ref<HTMLElement | null>(null);

function onMove(e: PointerEvent): void {
  const node = el.value;
  if (!node) return;
  const r = node.getBoundingClientRect();
  node.style.setProperty('--sx', `${e.clientX - r.left}px`);
  node.style.setProperty('--sy', `${e.clientY - r.top}px`);
}
</script>

<template>
  <div
    ref="el"
    class="spotlight relative overflow-hidden rounded-2xl border border-border bg-card"
    @pointermove="onMove"
  >
    <div class="relative z-10 h-full">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.spotlight::before,
.spotlight::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
}
/* Surface glow */
.spotlight::before {
  background: radial-gradient(
    420px circle at var(--sx, 50%) var(--sy, 50%),
    rgba(231, 35, 159, 0.1),
    transparent 45%
  );
}
/* Border glow: a gradient masked down to the 1px edge */
.spotlight::after {
  padding: 1px;
  background: radial-gradient(
    260px circle at var(--sx, 50%) var(--sy, 50%),
    rgba(231, 35, 159, 0.7),
    transparent 60%
  );
  mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  mask-composite: exclude;
}
.spotlight:hover::before,
.spotlight:hover::after {
  opacity: 1;
}
</style>
