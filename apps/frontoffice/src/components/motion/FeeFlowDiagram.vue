<template>
  <div class="grid grid-cols-[auto_minmax(3rem,1fr)_auto] items-stretch gap-0 text-xs">
    <div class="flex items-center">
      <div
        class="rounded-lg border border-border bg-muted/40 px-2.5 py-2 font-semibold text-foreground"
      >
        {{ sourceLabel }}
      </div>
    </div>

    <svg
      class="h-full w-full text-primary"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <FlowLine
        v-for="(branch, i) in branches"
        :key="branch.label"
        :d="pathTo(i)"
        :active="branch.percent > 0"
        :width="strokeFor(branch.percent)"
      />
    </svg>

    <ul class="flex flex-col justify-between gap-1.5" :aria-label="sourceLabel">
      <li
        v-for="branch in branches"
        :key="branch.label"
        class="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5"
        :class="branch.percent > 0 ? '' : 'opacity-50'"
      >
        <span class="text-muted-foreground">{{ branch.label }}</span>
        <span class="font-bold tabular-nums text-foreground">{{ branch.percent }}%</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import FlowLine from './FlowLine.vue';

/**
 * Where a revenue stream goes: one source on the left, one branch per destination on the right,
 * joined by flowing lines whose width follows each share. Empty branches stay still and faint.
 */
const props = defineProps<{
  sourceLabel: string;
  items: readonly { label: string; percent: number }[];
}>();

const branches = computed(() =>
  props.items.map((i) => ({ ...i, percent: Math.max(0, i.percent) })),
);

/** Cubic curve from the source (left middle) to the centre of branch `i` (right). */
function pathTo(i: number): string {
  const n = branches.value.length;
  const y = ((i + 0.5) / n) * 100;
  return `M0 50 C50 50 50 ${y} 100 ${y}`;
}

function strokeFor(percent: number): number {
  return 1 + (Math.min(100, percent) / 100) * 3;
}
</script>
