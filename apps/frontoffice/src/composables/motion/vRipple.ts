import type { Directive } from 'vue';

const handlers = new WeakMap<HTMLElement, (e: PointerEvent) => void>();

/**
 * `v-ripple` spreads a soft circle from where a button is pressed (styles in motion.css). The
 * circle is a throwaway child span removed when its animation ends; nothing is added under
 * prefers-reduced-motion.
 */
export const vRipple: Directive<HTMLElement> = {
  mounted(el) {
    el.classList.add('motion-ripple-host');
    const onDown = (e: PointerEvent) => {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const rect = el.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const ripple = document.createElement('span');
      ripple.className = 'motion-ripple';
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
      el.appendChild(ripple);
    };
    el.addEventListener('pointerdown', onDown);
    handlers.set(el, onDown);
  },
  unmounted(el) {
    const onDown = handlers.get(el);
    if (onDown) el.removeEventListener('pointerdown', onDown);
    handlers.delete(el);
  },
};
