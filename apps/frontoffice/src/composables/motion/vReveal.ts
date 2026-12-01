import type { Directive } from 'vue';

const observers = new WeakMap<HTMLElement, IntersectionObserver>();

/**
 * `v-reveal` fades and lifts an element in the first time it scrolls into view (styles in
 * motion.css). `v-reveal="120"` delays it by 120 ms, for staggering siblings. Without
 * IntersectionObserver (tests, old browsers) the element is shown at once.
 */
export const vReveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    if (binding.value) el.style.setProperty('--reveal-delay', `${binding.value}ms`);
    if (typeof IntersectionObserver === 'undefined') {
      el.dataset.reveal = 'shown';
      return;
    }
    el.dataset.reveal = 'hidden';
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        el.dataset.reveal = 'shown';
        observer.disconnect();
        observers.delete(el);
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    observer.observe(el);
    observers.set(el, observer);
  },
  unmounted(el) {
    observers.get(el)?.disconnect();
    observers.delete(el);
  },
};
