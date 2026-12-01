import { nextTick, onBeforeUnmount, ref, watch, type MaybeRefOrGetter, toValue } from 'vue';

export interface FlashOptions {
  /** Class while the value has just risen (default: green text flash). */
  up?: string;
  /** Class while the value has just fallen (default: red text flash); null for none. */
  down?: string | null;
  holdMs?: number;
}

/**
 * Returns a class that flashes when `value` rises or falls (motion-text-up / motion-text-down in
 * motion.css by default), for live prices and counters. The first value and non-finite values
 * never flash.
 */
export function useFlashOnChange(
  value: MaybeRefOrGetter<number | null | undefined>,
  { up = 'motion-text-up', down = 'motion-text-down', holdMs = 900 }: FlashOptions = {},
) {
  const flashClass = ref<string | undefined>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  watch(
    () => toValue(value),
    async (next, prev) => {
      if (next == null || prev == null || !Number.isFinite(next) || !Number.isFinite(prev)) return;
      const cls = next > prev ? up : next < prev ? down : null;
      if (!cls) return;
      // Clear first so a second move in the same direction restarts the animation.
      flashClass.value = undefined;
      await nextTick();
      flashClass.value = cls;
      clearTimeout(timer);
      timer = setTimeout(() => (flashClass.value = undefined), holdMs);
    },
  );

  onBeforeUnmount(() => clearTimeout(timer));
  return flashClass;
}
