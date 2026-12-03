<script setup lang="ts">
/**
 * Empty state shared by every page. It rises in, its parts follow in a short stagger, and the
 * Goton logo floats inside a soft ring with two orbiting dots. Under the mouse the logo leans
 * toward the pointer on springs, the glow follows it and the orbit speeds up. Under reduced motion
 * it simply appears (motion-v follows MotionConfig, the CSS loops stop through the media query).
 */
import { ref, type HTMLAttributes } from 'vue';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion-v';
import { cn } from '@/lib/utils';

interface Props {
  title?: string;
  description?: string;
  class?: HTMLAttributes['class'];
}

const props = withDefaults(defineProps<Props>(), {
  title: 'No items found',
  description: 'Nothing to display at this moment.',
});

const root = ref<{ $el: HTMLElement } | null>(null);
const hovering = ref(false);
const reduced = useReducedMotion();

// Pointer offset from the card centre, -1..1 on each axis, smoothed by springs.
const px = useMotionValue(0);
const py = useMotionValue(0);
const sx = useSpring(px, { stiffness: 180, damping: 16 });
const sy = useSpring(py, { stiffness: 180, damping: 16 });
const logoX = useTransform(sx, [-1, 1], [-14, 14]);
const logoY = useTransform(sy, [-1, 1], [-10, 10]);
const logoRotX = useTransform(sy, [-1, 1], [18, -18]);
const logoRotY = useTransform(sx, [-1, 1], [-18, 18]);

function onMove(e: PointerEvent): void {
  if (e.pointerType !== 'mouse' || reduced.value) return;
  const el = root.value?.$el;
  if (!el) return;
  const r = el.getBoundingClientRect();
  px.set(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)));
  py.set(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)));
  // The glow is placed by CSS variables, so following the pointer costs no re-render.
  el.style.setProperty('--gx', `${e.clientX - r.left}px`);
  el.style.setProperty('--gy', `${e.clientY - r.top}px`);
  hovering.value = true;
}
function onLeave(): void {
  px.set(0);
  py.set(0);
  hovering.value = false;
}

/** Each part rises a little after the one before it. */
function rise(i: number) {
  return {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { type: 'spring', stiffness: 260, damping: 24, delay: 0.08 + i * 0.07 },
  } as const;
}
</script>

<template>
  <motion.div
    ref="root"
    :class="
      cn(
        'empty-state relative overflow-hidden flex flex-col items-center justify-center p-8 text-center rounded-2xl border border-dashed border-border bg-card/50 text-muted-foreground space-y-3',
        props.class,
      )
    "
    :initial="{ opacity: 0, scale: 0.98 }"
    :animate="{ opacity: 1, scale: 1 }"
    :transition="{ duration: 0.35, ease: 'easeOut' }"
    :data-hover="hovering || undefined"
    @pointermove="onMove"
    @pointerleave="onLeave"
  >
    <!-- Soft brand glow behind the icon, and a second one that follows the pointer -->
    <div class="empty-glow" aria-hidden="true" />
    <div class="empty-spot" aria-hidden="true" />

    <motion.div
      class="relative [perspective:400px]"
      :style="{ x: logoX, y: logoY }"
      :initial="{ opacity: 0, scale: 0.6 }"
      :animate="{ opacity: 1, scale: 1 }"
      :transition="{ type: 'spring', stiffness: 320, damping: 16, delay: 0.05 }"
    >
      <span class="empty-ring" aria-hidden="true" />
      <span class="empty-orbit" aria-hidden="true">
        <span class="empty-dot" />
        <span class="empty-dot empty-dot--b" />
      </span>
      <div class="empty-icon relative rounded-full bg-muted p-3">
        <!-- Every empty state carries the Goton mark; a page's icon slot is no longer shown. -->
        <motion.img
          src="/logo-pink.svg"
          alt=""
          class="h-7 w-7 object-contain"
          :style="{ rotateX: logoRotX, rotateY: logoRotY }"
          :animate="{ scale: hovering ? 1.15 : 1 }"
          :transition="{ type: 'spring', stiffness: 300, damping: 15 }"
        />
      </div>
    </motion.div>

    <div class="relative space-y-1">
      <motion.h4 v-bind="rise(1)" class="text-sm font-semibold text-foreground">
        {{ props.title }}
      </motion.h4>
      <motion.p v-bind="rise(2)" class="text-xs text-muted-foreground max-w-sm font-sans">
        {{ props.description }}
      </motion.p>
    </div>
    <motion.div v-if="$slots.action" v-bind="rise(3)" class="relative pt-2">
      <slot name="action" />
    </motion.div>
  </motion.div>
</template>

<style scoped>
.empty-glow {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 260px;
  height: 260px;
  transform: translate(-50%, -60%);
  border-radius: 9999px;
  background: radial-gradient(closest-side, rgba(231, 35, 159, 0.12), transparent);
  pointer-events: none;
  animation: empty-breathe 5s ease-in-out infinite;
}
.empty-icon {
  animation: empty-float 4s ease-in-out infinite;
}
.empty-ring {
  position: absolute;
  inset: -6px;
  border-radius: 9999px;
  border: 1px solid rgba(231, 35, 159, 0.35);
  animation: empty-pulse 2.8s ease-out infinite;
}
.empty-orbit {
  position: absolute;
  inset: -12px;
  animation: empty-spin 9s linear infinite;
}
.empty-dot {
  position: absolute;
  top: 0;
  left: 50%;
  width: 6px;
  height: 6px;
  margin-left: -3px;
  border-radius: 9999px;
  background: #e7239f;
  box-shadow: 0 0 8px rgba(231, 35, 159, 0.8);
}
.empty-dot--b {
  top: auto;
  bottom: 0;
  width: 4px;
  height: 4px;
  margin-left: -2px;
  background: #b05cff;
  box-shadow: 0 0 8px rgba(176, 92, 255, 0.8);
}
.empty-spot {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.3s ease;
  background: radial-gradient(
    240px circle at var(--gx, 50%) var(--gy, 50%),
    rgba(231, 35, 159, 0.14),
    transparent 60%
  );
}
.empty-state {
  transition: border-color 0.3s ease;
}
.empty-state[data-hover] {
  border-color: rgba(231, 35, 159, 0.45);
}
.empty-state[data-hover] .empty-spot {
  opacity: 1;
}
.empty-state[data-hover] .empty-orbit {
  animation-duration: 2.5s;
}
.empty-state[data-hover] .empty-icon {
  box-shadow:
    0 0 0 1px rgba(231, 35, 159, 0.35),
    0 8px 24px -8px rgba(231, 35, 159, 0.6);
}
@keyframes empty-float {
  50% {
    transform: translateY(-4px);
  }
}
@keyframes empty-pulse {
  0% {
    transform: scale(0.9);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.35);
    opacity: 0;
  }
}
@keyframes empty-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes empty-breathe {
  50% {
    opacity: 0.55;
  }
}
@media (prefers-reduced-motion: reduce) {
  .empty-glow,
  .empty-icon,
  .empty-ring,
  .empty-orbit {
    animation: none;
  }
  .empty-ring {
    opacity: 0;
  }
}
</style>
