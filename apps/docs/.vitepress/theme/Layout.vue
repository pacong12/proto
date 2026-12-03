<script setup lang="ts">
/**
 * The default VitePress layout with Goton's motion layer: a liquid backdrop and the 3D coin on
 * the home hero, a reading progress bar on doc pages, a spotlight that follows the pointer over
 * cards, page content that rises in on every navigation, and doc blocks that reveal on scroll.
 * Everything is CSS driven and stops under prefers-reduced-motion.
 */
import DefaultTheme from 'vitepress/theme';
import { useRoute } from 'vitepress';
import { nextTick, onMounted, onUnmounted, watch } from 'vue';
import HeroCoin from './components/HeroCoin.vue';
import LiquidBackdrop from './components/LiquidBackdrop.vue';
import ReadingProgress from './components/ReadingProgress.vue';

const route = useRoute();

/** Cards that carry the pointer spotlight. */
const SPOTLIGHT = '.VPFeature, .VPTeamMembersItem, .custom-block, .vp-doc table';
/** Doc blocks that rise in as they scroll into view. */
const REVEAL =
  '.vp-doc h2, .vp-doc h3, .vp-doc > div > p, .vp-doc table, .vp-doc .custom-block, .vp-doc div[class*="language-"], .vp-doc ol, .vp-doc ul';

let observer: IntersectionObserver | undefined;

/** Brand marks: no drag and no "Save image" from the context menu. */
const PROTECTED = '.VPNavBarTitle, .VPHero .image, .VPImage';

function guardLogo(event: Event): void {
  if ((event.target as Element | null)?.closest?.(PROTECTED)) event.preventDefault();
}

function onPointerMove(event: PointerEvent): void {
  const card = (event.target as Element | null)?.closest?.(SPOTLIGHT) as HTMLElement | null;
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty('--sx', `${event.clientX - box.left}px`);
  card.style.setProperty('--sy', `${event.clientY - box.top}px`);
}

/** Restart the enter animation of the page content and watch its blocks for the reveal. */
async function animatePage(): Promise<void> {
  await nextTick();
  const content = document.querySelector('.VPContent');
  if (content) {
    content.classList.remove('page-enter');
    void (content as HTMLElement).offsetWidth;
    content.classList.add('page-enter');
  }
  observer?.disconnect();
  if (!observer) return;
  document.querySelectorAll(REVEAL).forEach((el, i) => {
    const node = el as HTMLElement;
    const box = node.getBoundingClientRect();
    // Blocks already on screen are part of the page enter; only the ones below wait for scroll.
    if (box.top < window.innerHeight) return;
    node.classList.add('reveal');
    node.style.setProperty('--reveal-delay', `${(i % 3) * 40}ms`);
    observer?.observe(node);
  });
}

onMounted(() => {
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('contextmenu', guardLogo);
  document.addEventListener('dragstart', guardLogo);
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('revealed');
          observer?.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
  }
  void animatePage();
});

onUnmounted(() => {
  document.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('contextmenu', guardLogo);
  document.removeEventListener('dragstart', guardLogo);
  observer?.disconnect();
});

watch(
  () => route.path,
  () => void animatePage(),
);
</script>

<template>
  <DefaultTheme.Layout>
    <template #layout-top>
      <ReadingProgress />
    </template>
    <template #home-hero-before>
      <LiquidBackdrop />
    </template>
    <template #home-hero-image>
      <HeroCoin />
    </template>
  </DefaultTheme.Layout>
</template>
