<template>
  <canvas ref="canvas" class="pointer-events-none block h-full w-full" aria-hidden="true" />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useEventListener } from '@vueuse/core';
import { useCanvasLoop, type CanvasFrame } from '@/composables/motion';

/**
 * Drifting particles joined by faint lines when they come close, drawn on a canvas that fills
 * its parent. Colors follow the canvas's CSS `color` (set it with a text-* class), so the field
 * follows the theme. With `interactive`, particles near the pointer are pushed away.
 */
const props = withDefaults(
  defineProps<{
    /** Particles per 10,000 px² of canvas. */
    density?: number;
    /** Largest distance, in px, at which two particles are joined. */
    linkDistance?: number;
    /** Drift speed in px per second. */
    speed?: number;
    interactive?: boolean;
  }>(),
  { density: 0.9, linkDistance: 110, speed: 14, interactive: false },
);

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

const MAX_PARTICLES = 160;
const POINTER_RADIUS = 120;

const canvas = ref<HTMLCanvasElement | null>(null);
let particles: Particle[] = [];
let color = '#888';
let frameCount = 0;
const pointer = { x: 0, y: 0, active: false };

function seed(width: number, height: number) {
  const count = Math.min(MAX_PARTICLES, Math.round(((width * height) / 10_000) * props.density));
  particles = Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = props.speed * (0.4 + Math.random() * 0.6);
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 0.8 + Math.random() * 1.4,
    };
  });
}

function step(p: Particle, { width, height, delta }: CanvasFrame) {
  if (pointer.active) {
    const dx = p.x - pointer.x;
    const dy = p.y - pointer.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < POINTER_RADIUS) {
      const push = ((POINTER_RADIUS - dist) / POINTER_RADIUS) * 60 * delta;
      p.x += (dx / dist) * push;
      p.y += (dy / dist) * push;
    }
  }
  p.x += p.vx * delta;
  p.y += p.vy * delta;
  // Wrap around the edges so the field never empties.
  if (p.x < -10) p.x = width + 10;
  else if (p.x > width + 10) p.x = -10;
  if (p.y < -10) p.y = height + 10;
  else if (p.y > height + 10) p.y = -10;
}

function draw(frame: CanvasFrame) {
  const { ctx, width, height } = frame;
  // The theme can change at any time; re-read the color now and then rather than every frame.
  if (frameCount++ % 30 === 0 && canvas.value) color = getComputedStyle(canvas.value).color;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.6;

  const linkSq = props.linkDistance * props.linkDistance;
  for (let i = 0; i < particles.length; i++) {
    const a = particles[i]!;
    step(a, frame);
    for (let j = i + 1; j < particles.length; j++) {
      const b = particles[j]!;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > linkSq) continue;
      ctx.globalAlpha = (1 - distSq / linkSq) * 0.35;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

useCanvasLoop(canvas, draw, { onResize: seed });

if (props.interactive) {
  useEventListener(window, 'pointermove', (e: PointerEvent) => {
    const rect = canvas.value?.getBoundingClientRect();
    if (!rect) return;
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active =
      pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
  });
}
</script>
