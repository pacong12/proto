<script setup lang="ts">
/**
 * A liquid wash of brand blobs behind the home hero. The blobs drift on their own, lean away
 * from the pointer at different depths, and a soft light follows the cursor. CSS only; the
 * pointer just moves custom properties.
 */
import { onMounted, onUnmounted, ref } from 'vue';

const root = ref<HTMLElement | null>(null);

function onMove(event: PointerEvent): void {
  const el = root.value;
  if (!el) return;
  const box = el.getBoundingClientRect();
  el.style.setProperty('--px', `${(event.clientX / window.innerWidth - 0.5).toFixed(3)}`);
  el.style.setProperty('--py', `${(event.clientY / window.innerHeight - 0.5).toFixed(3)}`);
  el.style.setProperty('--cx', `${event.clientX - box.left}px`);
  el.style.setProperty('--cy', `${event.clientY - box.top}px`);
}

onMounted(() => window.addEventListener('pointermove', onMove, { passive: true }));
onUnmounted(() => window.removeEventListener('pointermove', onMove));
</script>

<template>
  <div ref="root" class="liquid" aria-hidden="true">
    <span class="layer" :style="{ '--depth': 60 }"><span class="blob blob-a" /></span>
    <span class="layer" :style="{ '--depth': -90 }"><span class="blob blob-b" /></span>
    <span class="layer" :style="{ '--depth': 40 }"><span class="blob blob-c" /></span>
    <span class="cursor" />
    <span class="grain" />
  </div>
</template>

<style scoped>
.liquid {
  --px: 0;
  --py: 0;
  --cx: 70%;
  --cy: 30%;
  position: absolute;
  inset: -12rem 0 auto;
  height: 52rem;
  overflow: hidden;
  pointer-events: none;
  z-index: -1;
  mask-image: linear-gradient(180deg, #000 55%, transparent);
}
/* Each layer leans with the pointer by its own depth; the blob inside keeps drifting. */
.layer {
  position: absolute;
  inset: 0;
  transform: translate(calc(var(--px) * var(--depth) * 1px), calc(var(--py) * var(--depth) * 1px));
  transition: transform 1.2s cubic-bezier(0.16, 1, 0.3, 1);
}
.blob {
  position: absolute;
  border-radius: 9999px;
  filter: blur(80px);
  opacity: 0.55;
  will-change: transform;
}
.blob-a {
  width: 34rem;
  height: 34rem;
  right: 6%;
  top: 8rem;
  background: radial-gradient(circle at 30% 30%, #ff5cc8, #e7239f 55%, transparent 70%);
  animation: drift-a 18s ease-in-out infinite alternate;
}
.blob-b {
  width: 30rem;
  height: 30rem;
  right: 28%;
  top: 22rem;
  background: radial-gradient(circle at 60% 40%, #a78bfa, #8b5cf6 55%, transparent 70%);
  animation: drift-b 22s ease-in-out infinite alternate;
}
.blob-c {
  width: 26rem;
  height: 26rem;
  left: -6rem;
  top: 6rem;
  background: radial-gradient(circle, #3b0764, transparent 70%);
  opacity: 0.7;
  animation: drift-c 26s ease-in-out infinite alternate;
}
/* A light that trails the cursor through the liquid. */
.cursor {
  position: absolute;
  left: 0;
  top: 0;
  width: 22rem;
  height: 22rem;
  margin: -11rem 0 0 -11rem;
  border-radius: 9999px;
  background: radial-gradient(circle, rgba(255, 122, 209, 0.55), transparent 65%);
  filter: blur(40px);
  mix-blend-mode: screen;
  transform: translate(var(--cx), var(--cy));
  transition: transform 0.9s cubic-bezier(0.16, 1, 0.3, 1);
}
.grain {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1px);
  background-size: 22px 22px;
  mask-image: radial-gradient(ellipse at 70% 30%, #000, transparent 70%);
}
:root:not(.dark) .blob {
  opacity: 0.28;
}
:root:not(.dark) .cursor {
  mix-blend-mode: multiply;
  opacity: 0.35;
}
@keyframes drift-a {
  to {
    transform: translate(-8rem, 5rem) scale(1.18);
  }
}
@keyframes drift-b {
  to {
    transform: translate(9rem, -4rem) scale(0.86);
  }
}
@keyframes drift-c {
  to {
    transform: translate(6rem, 8rem) scale(1.1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .blob {
    animation: none;
  }
  .layer,
  .cursor {
    transition: none;
  }
}
</style>
