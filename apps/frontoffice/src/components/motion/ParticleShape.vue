<template>
  <span class="relative inline-block" :style="{ width: `${width}px`, height: `${height}px` }">
    <canvas ref="canvas" class="block h-full w-full" aria-hidden="true" />
    <span class="sr-only">{{ label ?? text }}</span>
  </span>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useEventListener } from '@vueuse/core';
import { useCanvasLoop, type CanvasFrame } from '@/composables/motion';

/**
 * A text or an image drawn as particles: they fly in from random spots to form the shape,
 * scatter away from the pointer and spring back.
 *
 * - `text` is drawn in the element's CSS font family, in its CSS `color`.
 * - `src` (an image, e.g. a logo SVG) keeps each particle in the image's own color.
 *
 * `label` (or the text) stays in the DOM for screen readers and search.
 */
const props = withDefaults(
  defineProps<{
    text?: string;
    src?: string;
    label?: string;
    /** Box size in CSS px; the shape is fitted inside it. */
    width?: number;
    height?: number;
    fontWeight?: number;
    /** Sampling step in px: smaller is denser (and heavier). */
    gap?: number;
  }>(),
  { width: 320, height: 140, fontWeight: 900, gap: 4 },
);

interface Particle {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  /** Own color for image shapes; text particles use the CSS color. */
  color?: string;
}

/** Pointer reach: 60 px, or less for a small shape so it does not scatter whole. */
const MAX_POINTER_RADIUS = 60;
const SPRING = 7;
const DAMPING = 0.82;

const canvas = ref<HTMLCanvasElement | null>(null);
let particles: Particle[] = [];
let image: HTMLImageElement | null = null;
let color = '#888';
let frameCount = 0;
const pointer = { x: -9999, y: -9999 };

/** Paints the shape on an off-screen canvas of the given size. */
function paintShape(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  if (props.src) {
    if (!image?.complete || !image.naturalWidth) return false;
    const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    return true;
  }
  if (!props.text) return false;
  const family = (canvas.value && getComputedStyle(canvas.value).fontFamily) || 'sans-serif';
  let size = height;
  ctx.font = `${props.fontWeight} ${size}px ${family}`;
  const measured = ctx.measureText(props.text).width;
  if (measured > width * 0.92) size = Math.floor((size * width * 0.92) / measured);
  ctx.font = `${props.fontWeight} ${size}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(props.text, width / 2, height / 2 + size * 0.05);
  return true;
}

function seed(width: number, height: number) {
  particles = [];
  if (width === 0 || height === 0) return;
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx || !paintShape(ctx, width, height)) return;

  const data = ctx.getImageData(0, 0, width, height).data;
  for (let y = 0; y < height; y += props.gap) {
    for (let x = 0; x < width; x += props.gap) {
      const i = (y * width + x) * 4;
      if (data[i + 3]! < 128) continue;
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        tx: x,
        ty: y,
        vx: 0,
        vy: 0,
        color: props.src ? `rgb(${data[i]} ${data[i + 1]} ${data[i + 2]})` : undefined,
      });
    }
  }
}

function draw({ ctx, width, height, delta }: CanvasFrame) {
  if (frameCount++ % 30 === 0 && canvas.value) color = getComputedStyle(canvas.value).color;
  ctx.clearRect(0, 0, width, height);
  const still = delta === 0; // reduced motion: draw the finished shape
  const dot = Math.max(0.75, props.gap * 0.45);
  const reach = Math.min(MAX_POINTER_RADIUS, Math.max(width, height) * 0.4);

  for (const p of particles) {
    if (still) {
      p.x = p.tx;
      p.y = p.ty;
    } else {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < reach) {
        const push = (reach - dist) / reach;
        p.vx += (dx / dist) * push * 12;
        p.vy += (dy / dist) * push * 12;
      }
      p.vx = (p.vx + (p.tx - p.x) * SPRING * delta) * DAMPING;
      p.vy = (p.vy + (p.ty - p.y) * SPRING * delta) * DAMPING;
      p.x += p.vx;
      p.y += p.vy;
    }
    ctx.fillStyle = p.color ?? color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, dot, 0, Math.PI * 2);
    ctx.fill();
  }
}

const { renderOnce } = useCanvasLoop(canvas, draw, { onResize: seed });

/** Samples the shape again (after a font or the image loads, or the shape changes). */
function reseed() {
  const el = canvas.value;
  if (!el) return;
  seed(el.clientWidth, el.clientHeight);
  renderOnce();
}

function loadImage(src: string | undefined) {
  image = null;
  if (!src || typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    image = img;
    reseed();
  };
  img.src = src;
}

onMounted(() => {
  loadImage(props.src);
  // Web fonts may arrive after mount: sample the glyphs again once they have loaded.
  if (props.text) document.fonts?.ready.then(reseed);
});
watch(() => props.src, loadImage);
watch(() => props.text, reseed);

useEventListener(window, 'pointermove', (e: PointerEvent) => {
  const rect = canvas.value?.getBoundingClientRect();
  if (!rect) return;
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
});
useEventListener(document, 'pointerleave', () => {
  pointer.x = pointer.y = -9999;
});
</script>
