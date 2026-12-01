import { onBeforeUnmount, ref, watch, type MaybeRefOrGetter, toValue } from 'vue';

/**
 * Tracks which items of a live list are new since the list first loaded, for an entry animation.
 * Items present on the first non-empty render are never fresh, so a page load does not flash
 * every row. A key stays fresh for `holdMs`, long enough for its animation to finish.
 */
export function useFreshKeys<T>(
  items: MaybeRefOrGetter<readonly T[]>,
  keyOf: (item: T) => string,
  holdMs = 1500,
) {
  const fresh = ref(new Set<string>());
  const seen = new Set<string>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let primed = false;

  watch(
    () => toValue(items).map(keyOf),
    (keys) => {
      if (!primed) {
        if (keys.length === 0) return;
        keys.forEach((k) => seen.add(k));
        primed = true;
        return;
      }
      const added = keys.filter((k) => !seen.has(k));
      if (added.length === 0) return;
      added.forEach((k) => seen.add(k));
      fresh.value = new Set([...fresh.value, ...added]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        const next = new Set(fresh.value);
        added.forEach((k) => next.delete(k));
        fresh.value = next;
      }, holdMs);
      timers.add(timer);
    },
    { immediate: true },
  );

  onBeforeUnmount(() => timers.forEach(clearTimeout));

  return { isFresh: (item: T) => fresh.value.has(keyOf(item)) };
}
