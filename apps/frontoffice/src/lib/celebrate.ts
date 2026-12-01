import { shallowRef } from 'vue';

export interface CelebrateOptions {
  /** Burst origin in viewport px; defaults to the top centre of the screen. */
  x?: number;
  y?: number;
  /** Particle colors; defaults to the brand pink with white and the bullish green. */
  colors?: string[];
  /** Number of pieces. */
  count?: number;
}

export interface CelebrateBurst extends Required<Omit<CelebrateOptions, 'x' | 'y'>> {
  id: number;
  x?: number;
  y?: number;
}

const BRAND_COLORS = ['#fc4198', '#e7239f', '#ffffff', '#22c55e'];

/** The latest burst; ConfettiOverlay (mounted once in App.vue) draws each one it sees. */
export const lastBurst = shallowRef<CelebrateBurst | null>(null);
let nextId = 1;

/** Fires a confetti burst over the page, e.g. when a launch or a graduation lands. */
export function celebrate(options: CelebrateOptions = {}): void {
  lastBurst.value = {
    id: nextId++,
    x: options.x,
    y: options.y,
    colors: options.colors ?? BRAND_COLORS,
    count: options.count ?? 140,
  };
}

/** Bursts from the centre of an element (a button or a badge). */
export function celebrateFrom(el: Element | null | undefined, options: CelebrateOptions = {}) {
  const rect = el?.getBoundingClientRect();
  celebrate(
    rect ? { ...options, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : options,
  );
}
