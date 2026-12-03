<script setup lang="ts">
/**
 * The giant "goton" wordmark closing the footer. Letters rise in a stagger when it scrolls into
 * view, and a brand-pink light follows the pointer inside the letterforms.
 */
import { ref } from 'vue';
import { motion } from 'motion-v';

const letters = 'goton'.split('');
const el = ref<HTMLElement | null>(null);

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
    aria-hidden="true"
    @pointermove="onMove"
  >
    <motion.span
      v-for="(ch, i) in letters"
      :key="i"
      class="wordmark-letter font-black leading-[0.8] tracking-[-0.06em]"
      :initial="{ y: '60%', opacity: 0 }"
      :while-in-view="{
        y: '0%',
        opacity: 1,
        transition: { type: 'spring', stiffness: 120, damping: 18, delay: i * 0.06 },
      }"
      :in-view-options="{ once: true, amount: 0.3 }"
      >{{ ch }}</motion.span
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
  opacity: 0.85;
}
.wordmark {
  mask-image: linear-gradient(180deg, #000 35%, transparent 100%);
}
</style>
