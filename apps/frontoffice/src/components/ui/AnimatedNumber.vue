<script setup lang="ts">
/**
 * A live number that springs to each new value and flashes green or red with the direction of
 * the move, so price and market-cap updates read as ticks rather than silent text swaps. The
 * first value renders as is; with prefers-reduced-motion the number jumps and nothing flashes.
 */
import { computed, ref, watch } from 'vue';
import {
  motion,
  RowValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion-v';

const props = defineProps<{
  value: number | string | null | undefined;
  format: (value: number) => string;
}>();

const toNumber = (v: typeof props.value): number => {
  const n = typeof v === 'string' ? parseFloat(v) : (v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const target = useMotionValue(toNumber(props.value));
const spring = useSpring(target, { stiffness: 140, damping: 24 });
const text = useTransform(spring, (v) => props.format(v));
const reduced = useReducedMotion();

const flashKey = ref(0);
const direction = ref<'up' | 'down' | null>(null);

watch(
  () => toNumber(props.value),
  (next, prev) => {
    if (next === prev) return;
    if (reduced.value) {
      target.jump(next);
      spring.jump(next);
      return;
    }
    target.set(next);
    direction.value = next > prev ? 'up' : 'down';
    flashKey.value += 1;
  },
);

const flashColor = computed(() =>
  direction.value === 'up' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(244, 63, 94, 0.22)',
);
</script>

<template>
  <motion.span
    :key="flashKey"
    class="inline-block rounded px-0.5 -mx-0.5"
    :initial="direction ? { backgroundColor: flashColor } : false"
    :animate="{ backgroundColor: 'rgba(0, 0, 0, 0)' }"
    :transition="{ duration: 0.9, ease: 'easeOut' }"
  >
    <RowValue :value="text" />
  </motion.span>
</template>
