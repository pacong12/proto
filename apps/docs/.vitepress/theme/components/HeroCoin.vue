<script setup lang="ts">
/**
 * The Goton coin on the home hero: a pearl face with the pink mark, a stacked rim for depth, a
 * slow float and a tilt toward the pointer, with each enabled network's coin in orbit around it.
 * Marks are CSS backgrounds rather than images, so they cannot be dragged or saved from the
 * context menu.
 */
import { onMounted, onUnmounted, ref } from 'vue';

const coin = ref<HTMLElement | null>(null);
const RIM_LAYERS = 14;
// eslint-disable-next-line no-undef -- injected by vite.define in .vitepress/config.ts
const networks = __GOTON_NETWORKS__;

function onMove(event: PointerEvent): void {
  const el = coin.value;
  if (!el) return;
  const x = event.clientX / window.innerWidth - 0.5;
  const y = event.clientY / window.innerHeight - 0.5;
  el.style.setProperty('--ry', `${x * 28}deg`);
  el.style.setProperty('--rx', `${-y * 22}deg`);
}

onMounted(() => window.addEventListener('pointermove', onMove, { passive: true }));
onUnmounted(() => window.removeEventListener('pointermove', onMove));
</script>

<template>
  <div class="stage" aria-hidden="true" @contextmenu.prevent @dragstart.prevent>
    <div class="glow" />
    <div class="scene">
      <!-- Network coins on a tilted orbit; each counter-rotates to stay upright. -->
      <div class="orbit" :style="{ '--count': networks.length }">
        <span class="ring" />
        <span class="sparks">
          <i v-for="n in 10" :key="n" :style="{ '--n': n }" />
        </span>
        <div
          v-for="(net, i) in networks"
          :key="net.slug"
          class="satellite"
          :style="{ '--phase': i / networks.length }"
        >
          <div class="mini-coin" :title="net.name">
            <div class="mini-wobble" :style="{ animationDelay: `${i * -1.3}s` }">
              <span class="mini-rim" />
              <span
                class="mini-face"
                :style="{ backgroundImage: `url(/chains/${net.slug}.svg)` }"
              />
              <span class="mini-sheen" />
            </div>
          </div>
        </div>
      </div>

      <div ref="coin" class="coin">
        <span
          v-for="i in RIM_LAYERS"
          :key="i"
          class="rim"
          :style="{ transform: `translateZ(${-i * 1.6}px)` }"
        />
        <div class="face">
          <div class="inner">
            <span class="mark" />
          </div>
          <span class="sheen" />
        </div>
      </div>
    </div>
    <div class="shadow" />
  </div>
</template>

<style scoped>
.stage {
  position: relative;
  width: 560px;
  height: 560px;
  margin: -110px;
  display: grid;
  place-items: center;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
/* Orbit and coin share one 3D space so network coins pass in front of and behind it. Glow
   and shadow stay outside it, flat, so the browser never slices them through a coin face. */
.scene {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  perspective: 900px;
  transform-style: preserve-3d;
}
.glow {
  position: absolute;
  inset: 26%;
  border-radius: 9999px;
  background: radial-gradient(circle, rgba(231, 35, 159, 0.45), transparent 65%);
  filter: blur(34px);
  animation: pulse 6s ease-in-out infinite;
}
.coin {
  --rx: 0deg;
  --ry: 0deg;
  position: relative;
  z-index: 2;
  width: 230px;
  height: 230px;
  transform-style: preserve-3d;
  transform: rotateX(calc(var(--rx) + 8deg)) rotateY(calc(var(--ry) - 14deg));
  transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
  animation: float 7s ease-in-out infinite;
}
.rim {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background: linear-gradient(90deg, #bdb5cc, #e9e5f0 40%, #a79fb8);
}
.face {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background: radial-gradient(circle at 30% 20%, #ffffff, #f1eef6 45%, #d9d3e4);
  border: 2px solid rgba(255, 255, 255, 0.85);
  display: grid;
  place-items: center;
  overflow: hidden;
  transform: translateZ(1px);
}
.inner {
  width: 82%;
  height: 82%;
  border-radius: 9999px;
  background: radial-gradient(circle at 35% 25%, #fbfaff, #ece8f3 70%);
  border: 1.5px solid rgba(120, 100, 160, 0.18);
  display: grid;
  place-items: center;
}
.mark {
  width: 46%;
  aspect-ratio: 1535 / 1674;
  background: url('/logo-pink.svg') center / contain no-repeat;
  filter: drop-shadow(0 2px 6px rgba(40, 20, 80, 0.3));
}
.sheen {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    115deg,
    transparent 30%,
    rgba(255, 255, 255, 0.75) 45%,
    transparent 60%
  );
  transform: translateX(-120%);
  animation: sheen 5.5s ease-in-out infinite;
}
.shadow {
  position: absolute;
  bottom: 96px;
  width: 170px;
  height: 22px;
  border-radius: 9999px;
  background: rgba(0, 0, 0, 0.45);
  filter: blur(12px);
  animation: shadow 7s ease-in-out infinite;
}

/* Orbit: one 3D space with the coin, so network coins sweep in front of it and behind it. */
.orbit {
  position: absolute;
  inset: 0;
  transform: rotateZ(-10deg) rotateX(58deg);
  transform-style: preserve-3d;
  transition: transform 0.9s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.stage:hover .orbit {
  transform: rotateZ(-10deg) rotateX(58deg) scale(1.1);
}
.ring {
  position: absolute;
  inset: 36px;
  border-radius: 9999px;
  border: 1.5px dashed rgba(231, 35, 159, 0.45);
  box-shadow:
    0 0 24px rgba(231, 35, 159, 0.25),
    inset 0 0 24px rgba(139, 92, 246, 0.2);
  animation: orbit 60s linear infinite;
}
.sparks {
  position: absolute;
  inset: 36px;
  animation: orbit 11s linear infinite reverse;
}
.sparks i {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 4px;
  height: 4px;
  margin: -2px;
  border-radius: 9999px;
  background: #ffd1ee;
  box-shadow: 0 0 8px 2px rgba(255, 122, 209, 0.8);
  transform: rotate(calc(var(--n) * 36deg)) translateY(-244px);
  animation: twinkle 2.4s ease-in-out infinite;
  animation-delay: calc(var(--n) * -0.37s);
}
.satellite {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  animation: orbit 18s linear infinite;
  animation-delay: calc(var(--phase) * -18s);
}
.mini-coin {
  position: absolute;
  left: 50%;
  top: 0;
  /* Float the coin above the orbit plane so the ring passes under it, not through it. */
  --lift: 42px;
  width: 72px;
  height: 72px;
  margin-left: -36px;
  transform-style: preserve-3d;
  /* Undo the orbit tilt and spin so the coin faces the viewer. */
  animation: upright 18s linear infinite;
  animation-delay: inherit;
  transition: scale 0.3s;
}
.mini-wobble {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  animation: wobble 4s ease-in-out infinite;
}
.mini-sheen {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  overflow: hidden;
  background: linear-gradient(
    115deg,
    transparent 35%,
    rgba(255, 255, 255, 0.8) 50%,
    transparent 65%
  );
  background-size: 250% 100%;
  animation: mini-sheen 3.2s ease-in-out infinite;
  mix-blend-mode: soft-light;
}
.mini-rim {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background: linear-gradient(90deg, #bdb5cc, #e9e5f0 40%, #a79fb8);
  transform: translate(2px, 4px);
}
.mini-face {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  border: 2px solid rgba(255, 255, 255, 0.85);
  background-color: #f1eef6;
  background-position: center;
  background-repeat: no-repeat;
  background-size: 64%;
  box-shadow:
    inset 0 -6px 14px rgba(80, 60, 120, 0.2),
    0 10px 20px -8px rgba(0, 0, 0, 0.5);
}
.stage:hover .mini-coin {
  scale: 1.18;
}

@keyframes orbit {
  to {
    transform: rotateZ(360deg);
  }
}
@keyframes upright {
  from {
    transform: translateZ(var(--lift)) rotateZ(0deg) rotateX(-58deg) rotateZ(10deg);
  }
  to {
    transform: translateZ(var(--lift)) rotateZ(-360deg) rotateX(-58deg) rotateZ(10deg);
  }
}
@keyframes wobble {
  0%,
  100% {
    transform: rotateY(-28deg) translateY(0);
  }
  50% {
    transform: rotateY(28deg) translateY(-6px);
  }
}
@keyframes mini-sheen {
  0% {
    background-position: 120% 0;
  }
  60%,
  100% {
    background-position: -120% 0;
  }
}
@keyframes twinkle {
  50% {
    opacity: 0.15;
    scale: 0.4;
  }
}
@keyframes float {
  50% {
    translate: 0 -16px;
  }
}
@keyframes shadow {
  50% {
    transform: scale(0.82);
    opacity: 0.6;
  }
}
@keyframes pulse {
  50% {
    transform: scale(1.12);
    opacity: 0.75;
  }
}
@keyframes sheen {
  60%,
  100% {
    transform: translateX(120%);
  }
}
@media (max-width: 960px) {
  .stage {
    width: 320px;
    height: 320px;
    margin: -24px;
  }
  .coin {
    width: 140px;
    height: 140px;
  }
  .shadow {
    bottom: 56px;
    width: 110px;
  }
  .mini-coin {
    --lift: 28px;
    width: 48px;
    height: 48px;
    margin-left: -24px;
  }
  .ring,
  .sparks {
    inset: 24px;
  }
  .sparks i {
    transform: rotate(calc(var(--n) * 36deg)) translateY(-136px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .coin,
  .glow,
  .sheen,
  .shadow,
  .satellite,
  .mini-coin,
  .mini-wobble,
  .mini-sheen,
  .ring,
  .sparks,
  .sparks i {
    animation: none;
  }
  .coin {
    transition: none;
  }
}
</style>
