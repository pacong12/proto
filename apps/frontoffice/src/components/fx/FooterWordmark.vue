<script setup lang="ts">
/**
 * The giant "goton" wordmark closing the footer. Letters rise in a stagger when it scrolls into
 * view, and a brand-pink light follows the pointer inside the letterforms. Plain CSS, so the
 * footer on every page does not pull the motion runtime into the entry chunk.
 */
import { ref } from 'vue';
import { useIntersectionObserver } from '@vueuse/core';

const letters = 'goton'.split('');
const el = ref<HTMLElement | null>(null);
const shown = ref(false);

const { stop } = useIntersectionObserver(
  el,
  ([entry]) => {
    if (entry?.isIntersecting) {
      shown.value = true;
      stop();
    }
  },
  { threshold: 0.3 },
);

function onMove(e: PointerEvent): void {
  const node = el.value;
  if (!node) return;
  // Viewport coordinates: each letter paints its own box, so the light is positioned against
  // the viewport (background-attachment: fixed) to run continuously across them.
  node.style.setProperty('--wx', `${e.clientX}px`);
  node.style.setProperty('--wy', `${e.clientY}px`);
}
</script>

<template>
  <div
    ref="el"
    class="wordmark relative flex justify-center overflow-hidden select-none"
    :class="{ shown }"
    aria-hidden="true"
    @pointermove="onMove"
  >
    <span
      v-for="(ch, i) in letters"
      :key="i"
      class="wordmark-letter font-black leading-[0.8] tracking-[-0.06em]"
      :style="{ transitionDelay: `${i * 60}ms` }"
      >{{ ch }}</span
    >
  </div>
</template>

<style scoped>
.wordmark-letter {
  font-size: clamp(5rem, 22vw, 20rem);
  color: transparent;
  background-image:
    radial-gradient(
      320px circle at var(--wx, -999px) var(--wy, -999px),
      rgba(231, 35, 159, 1),
      rgba(231, 35, 159, 0) 70%
    ),
    linear-gradient(var(--muted-foreground), var(--muted-foreground));
  background-attachment: fixed;
  background-clip: text;
  -webkit-background-clip: text;
}
.wordmark-letter {
  display: inline-block;
  transform: translateY(60%);
  opacity: 0;
  transition:
    transform 0.9s cubic-bezier(0.22, 1.2, 0.36, 1),
    opacity 0.6s ease-out;
}
.shown .wordmark-letter {
  transform: none;
  opacity: 0.85;
}
@media (prefers-reduced-motion: reduce) {
  .wordmark-letter {
    transform: none;
    transition: none;
  }
}
.wordmark {
  mask-image: linear-gradient(180deg, #000 35%, transparent 100%);
}
</style>
