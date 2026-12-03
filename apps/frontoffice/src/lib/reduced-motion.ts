import { MotionGlobalConfig } from 'motion-utils';

/**
 * Skips every motion-v animation while the OS asks for reduced motion, and follows the setting
 * when it changes. Done here rather than with a MotionConfig around the app, which would pull the
 * whole motion runtime into the entry chunk of every page.
 */
export function followReducedMotion(): void {
  if (typeof window === 'undefined' || !window.matchMedia) return;
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  MotionGlobalConfig.skipAnimations = query.matches;
  query.addEventListener('change', (event) => {
    MotionGlobalConfig.skipAnimations = event.matches;
  });
}
