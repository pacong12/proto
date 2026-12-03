import { ref } from 'vue';
import { useMutationObserver } from '@vueuse/core';

/** Whether the dark theme is on, following the `dark` class the theme toggle sets on <html>. */
export function useIsDark() {
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  const isDark = ref(root?.classList.contains('dark') ?? true);
  if (root) {
    useMutationObserver(
      root,
      () => {
        isDark.value = root.classList.contains('dark');
      },
      { attributes: true, attributeFilter: ['class'] },
    );
  }
  return isDark;
}
