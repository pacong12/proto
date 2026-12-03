<script setup lang="ts">
/** A thin brand bar across the top of doc pages showing how far the reader has scrolled. */
import { useData } from 'vitepress';
import { computed, onMounted, onUnmounted, ref } from 'vue';

const { frontmatter } = useData();
const progress = ref(0);
const visible = computed(() => frontmatter.value.layout !== 'home');

function update(): void {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress.value = max > 0 ? Math.min(1, window.scrollY / max) : 0;
}

onMounted(() => {
  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
});
onUnmounted(() => {
  window.removeEventListener('scroll', update);
  window.removeEventListener('resize', update);
});
</script>

<template>
  <div v-if="visible" class="progress" aria-hidden="true">
    <span :style="{ transform: `scaleX(${progress})` }" />
  </div>
</template>

<style scoped>
.progress {
  position: fixed;
  inset: 0 0 auto;
  height: 3px;
  z-index: 100;
  pointer-events: none;
}
.progress span {
  display: block;
  height: 100%;
  transform-origin: 0 50%;
  background: linear-gradient(90deg, #e7239f, #8b5cf6);
  box-shadow: 0 0 12px rgba(231, 35, 159, 0.6);
}
</style>
