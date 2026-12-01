import { computed, type MaybeRefOrGetter, toValue } from 'vue';
import { TransitionPresets, usePreferredReducedMotion, useTransition } from '@vueuse/core';

/**
 * Animates a number from its previous value to the new one (from 0 on first render), easing out.
 * Returns the in-between value; it jumps straight to the target under prefers-reduced-motion.
 */
export function useCountUp(target: MaybeRefOrGetter<number>, duration = 1200) {
  const reducedMotion = usePreferredReducedMotion();
  const source = computed(() => {
    const value = toValue(target);
    return Number.isFinite(value) ? value : 0;
  });
  return useTransition(source, {
    duration,
    transition: TransitionPresets.easeOutExpo,
    disabled: computed(() => reducedMotion.value === 'reduce'),
  });
}
