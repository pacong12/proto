<script setup lang="ts">
/**
 * Tilts its content in 3D toward the pointer on springs, and settles flat when the pointer
 * leaves. Off under prefers-reduced-motion (MotionConfig) and on touch, where there is no hover.
 */
import { motion, useReducedMotion, useSpring } from 'motion-v';

const props = withDefaults(defineProps<{ max?: number }>(), { max: 8 });

const reduced = useReducedMotion();
const spring = { stiffness: 220, damping: 20 };
const rotateX = useSpring(0, spring);
const rotateY = useSpring(0, spring);

function onMove(e: PointerEvent): void {
  if (reduced.value || e.pointerType !== 'mouse') return;
  const el = e.currentTarget as HTMLElement;
  const r = el.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width - 0.5;
  const ny = (e.clientY - r.top) / r.height - 0.5;
  rotateY.set(nx * props.max * 2);
  rotateX.set(-ny * props.max * 2);
}

function onLeave(): void {
  rotateX.set(0);
  rotateY.set(0);
}
</script>

<template>
  <div style="perspective: 900px" @pointermove="onMove" @pointerleave="onLeave">
    <motion.div class="h-full" :style="{ rotateX, rotateY, transformStyle: 'preserve-3d' }">
      <slot />
    </motion.div>
  </div>
</template>
