<template>
  <canvas
    ref="canvas"
    class="pointer-events-none fixed inset-0 z-[100] h-full w-full"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { usePreferredReducedMotion } from '@vueuse/core';
import { lastBurst, type CelebrateBurst } from '@/lib/celebrate';

/**
 * Draws the bursts fired with `celebrate()`. Mount once (App.vue). The canvas only animates while
 * pieces are in the air, and does nothing under prefers-reduced-motion.
 */
interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
  life: number;
}

const GRAVITY = 900; // px/s²
const DRAG = 0.985;
const LIFETIME = 2.6; // s

const canvas = ref<HTMLCanvasElement | null>(null);
const reducedMotion = usePreferredReducedMotion();
let pieces: Piece[] = [];
let raf = 0;
let last = 0;

function spawn(burst: CelebrateBurst) {
  const width = window.innerWidth;
  const x = burst.x ?? width / 2;
  const y = burst.y ?? window.innerHeight * 0.3;
  for (let i = 0; i < burst.count; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const speed = 350 + Math.random() * 550;
    pieces.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 6,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 12,
      color: burst.colors[i % burst.colors.length]!,
      life: LIFETIME * (0.7 + Math.random() * 0.3),
    });
  }
}

function resize(ctx: CanvasRenderingContext2D, el: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  el.width = Math.round(window.innerWidth * dpr);
  el.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function frame(now: number) {
  const el = canvas.value;
  const ctx = el?.getContext('2d');
  if (!el || !ctx) return;
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  ctx.clearRect(0, 0, el.width, el.height);

  pieces = pieces.filter((p) => (p.life -= dt) > 0);
  for (const p of pieces) {
    p.vy += GRAVITY * dt;
    p.vx *= DRAG;
    p.vy *= DRAG;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rotation += p.spin * dt;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / 0.6);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    // Flip the width with the rotation so pieces look like tumbling paper.
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size * Math.cos(p.rotation * 2), p.size / 2);
    ctx.restore();
  }

  raf = pieces.length > 0 ? requestAnimationFrame(frame) : 0;
  if (!raf) ctx.clearRect(0, 0, el.width, el.height);
}

watch(lastBurst, (burst) => {
  const el = canvas.value;
  const ctx = el?.getContext?.('2d');
  if (!burst || !el || !ctx || reducedMotion.value === 'reduce') return;
  if (!raf) resize(ctx, el);
  spawn(burst);
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
});

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf);
});
</script>
