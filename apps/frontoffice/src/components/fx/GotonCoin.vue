<script setup lang="ts">
/**
 * A 3D goton coin built from stacked CSS discs. It bobs on its own and tilts toward the pointer
 * on springs, so it feels weighted rather than glued to the cursor. `depth` scales how strongly
 * it follows (use a smaller value for coins meant to look further away).
 */
import { onBeforeUnmount, onMounted } from 'vue';
import { motion, useReducedMotion, useSpring, useTransform } from 'motion-v';

const props = withDefaults(
  defineProps<{
    size?: number;
    depth?: number;
    /** Resting tilt in degrees, so a pair of coins does not look identical. */
    restX?: number;
    restY?: number;
    /** Seconds of offset for the bobbing, to de-sync several coins. */
    phase?: number;
    /** Image on the face; the goton mark by default. */
    src?: string;
    /** Face image size as a share of the coin. */
    logoScale?: number;
    /** Clip the face image to a circle (for round network marks, not the goton mark). */
    round?: boolean;
  }>(),
  {
    size: 200,
    depth: 1,
    restX: 18,
    restY: -24,
    phase: 0,
    src: '/logo-pink.svg',
    logoScale: 0.42,
    round: false,
  },
);

const reduced = useReducedMotion();
const tiltX = useSpring(props.restX, { stiffness: 60, damping: 14, mass: 1.2 });
const tiltY = useSpring(props.restY, { stiffness: 60, damping: 14, mass: 1.2 });
const transform = useTransform(() => `rotateX(${tiltX.get()}deg) rotateY(${tiltY.get()}deg)`);

const LAYERS = 14;
const thickness = () => Math.max(6, props.size * 0.09);

function onPointer(e: PointerEvent): void {
  if (reduced.value) return;
  const nx = e.clientX / window.innerWidth - 0.5;
  const ny = e.clientY / window.innerHeight - 0.5;
  tiltY.set(props.restY + nx * 50 * props.depth);
  tiltX.set(props.restX - ny * 40 * props.depth);
}

onMounted(() => window.addEventListener('pointermove', onPointer, { passive: true }));
onBeforeUnmount(() => window.removeEventListener('pointermove', onPointer));
</script>

<template>
  <motion.div
    class="relative select-none pointer-events-none"
    :style="{ width: `${size}px`, height: `${size}px`, perspective: `${size * 5}px` }"
    :animate="reduced ? undefined : { y: [0, -size * 0.06, 0] }"
    :transition="{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: phase }"
    aria-hidden="true"
  >
    <!-- Soft contact shadow -->
    <div
      class="absolute left-1/2 -translate-x-1/2 rounded-full bg-black/25 dark:bg-black/60 blur-xl"
      :style="{ width: `${size * 0.7}px`, height: `${size * 0.12}px`, bottom: `${-size * 0.18}px` }"
    />
    <motion.div
      class="relative h-full w-full"
      :style="{ transformStyle: 'preserve-3d', transform }"
    >
      <!-- Rim: discs stacked along z give the coin its edge -->
      <div
        v-for="i in LAYERS"
        :key="i"
        class="absolute inset-0 rounded-full coin-rim"
        :style="{ transform: `translateZ(${-((i / LAYERS) * thickness())}px)` }"
      />
      <!-- Back face -->
      <div
        class="absolute inset-0 rounded-full coin-face"
        :style="{ transform: `translateZ(${-thickness()}px) rotateY(180deg)` }"
      />
      <!-- Front face -->
      <div class="absolute inset-0 rounded-full coin-face flex items-center justify-center">
        <div class="absolute inset-[9%] rounded-full coin-inner" />
        <img
          :src="src"
          alt=""
          draggable="false"
          class="relative object-contain drop-shadow-[0_2px_6px_rgba(40,20,80,0.3)]"
          :class="{ 'rounded-full': round }"
          :style="{ width: `${logoScale * 100}%` }"
        />
        <div class="absolute inset-0 rounded-full coin-sheen" />
      </div>
    </motion.div>
  </motion.div>
</template>

<style scoped>
.coin-face {
  background: radial-gradient(120% 120% at 30% 20%, #ffffff 0%, #f1eef6 45%, #d9d3e4 100%);
  box-shadow:
    inset 0 0 0 2px rgba(255, 255, 255, 0.8),
    inset 0 -10px 24px rgba(80, 60, 120, 0.18);
}
.coin-inner {
  background: radial-gradient(100% 100% at 35% 25%, #fbfaff 0%, #ece8f3 70%);
  box-shadow:
    inset 0 2px 6px rgba(80, 60, 120, 0.2),
    0 0 0 1px rgba(120, 100, 160, 0.15);
}
.coin-rim {
  background: linear-gradient(90deg, #bdb5cc, #e9e5f0 40%, #a79fb8);
}
.coin-sheen {
  background: linear-gradient(130deg, rgba(255, 255, 255, 0.55) 0%, transparent 35%);
  mix-blend-mode: soft-light;
}
</style>
