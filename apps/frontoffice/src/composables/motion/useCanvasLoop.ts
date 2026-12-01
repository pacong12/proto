import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue';
import {
  useDocumentVisibility,
  useIntersectionObserver,
  usePreferredReducedMotion,
} from '@vueuse/core';

export interface CanvasFrame {
  ctx: CanvasRenderingContext2D;
  /** CSS pixels (the context is already scaled for devicePixelRatio). */
  width: number;
  height: number;
  /** Seconds since the loop started. */
  time: number;
  /** Seconds since the previous frame, capped so a background tab does not jump. */
  delta: number;
}

export interface CanvasLoopOptions {
  /** Called when the canvas size changes, before the next frame (e.g. to re-seed particles). */
  onResize?: (width: number, height: number) => void;
}

const MAX_DPR = 2;
const MAX_DELTA = 1 / 20;

/**
 * Runs `draw` on every animation frame while the canvas is on screen, the tab is visible and the
 * user allows motion. With prefers-reduced-motion it draws one still frame instead. Handles
 * devicePixelRatio and resizing. Without a 2D context (SSR, tests) it does nothing.
 */
export function useCanvasLoop(
  canvas: Ref<HTMLCanvasElement | null | undefined>,
  draw: (frame: CanvasFrame) => void,
  options: CanvasLoopOptions = {},
) {
  const reducedMotion = usePreferredReducedMotion();
  const visibility = useDocumentVisibility();
  let ctx: CanvasRenderingContext2D | null = null;
  let width = 0;
  let height = 0;
  let raf = 0;
  let start = 0;
  let last = 0;
  let onScreen = false;
  let resizeObserver: ResizeObserver | undefined;

  const shouldRun = () =>
    onScreen && visibility.value === 'visible' && reducedMotion.value !== 'reduce';

  function resize() {
    const el = canvas.value;
    if (!el || !ctx) return;
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    width = el.clientWidth;
    height = el.clientHeight;
    el.width = Math.round(width * dpr);
    el.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    options.onResize?.(width, height);
    if (!shouldRun()) renderOnce();
  }

  function renderOnce() {
    if (!ctx || width === 0 || height === 0) return;
    draw({ ctx, width, height, time: 0, delta: 0 });
  }

  function frame(now: number) {
    if (!ctx) return;
    if (!start) start = last = now;
    const delta = Math.min(MAX_DELTA, (now - last) / 1000);
    last = now;
    draw({ ctx, width, height, time: (now - start) / 1000, delta });
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (shouldRun()) {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    } else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  useIntersectionObserver(canvas, ([entry]) => {
    onScreen = Boolean(entry?.isIntersecting);
    sync();
  });

  onMounted(() => {
    try {
      ctx = canvas.value?.getContext('2d') ?? null;
    } catch {
      ctx = null; // No canvas implementation (tests)
    }
    if (!ctx || typeof ResizeObserver === 'undefined') return;
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas.value!);
    resize();
  });

  // Tab visibility and reduced-motion changes start or stop the loop.
  watch([visibility, reducedMotion], sync);

  onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ctx = null;
  });

  return { renderOnce };
}
