<template>
  <span class="tabular-nums" :class="flash"
    ><AnimatedNumber :value="amount" :format="format"
  /></span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { AnimatedNumber } from '@/components/motion';
import { useFlashOnChange } from '@/composables/motion';

/**
 * A claimable dividend amount (as formatted by formatDividendAmount) that counts up to each new
 * value and flashes green when it grows, so streamed dividends visibly tick in.
 */
const props = defineProps<{ value: string }>();

const amount = computed(() => Number(props.value) || 0);
const flash = useFlashOnChange(amount, { down: null });

/** Same shape as formatDividendAmount: 4 decimals, 2 significant digits for dust. */
function format(value: number): string {
  return value > 0 && value < 0.0001
    ? value.toLocaleString('en-US', { maximumSignificantDigits: 2, useGrouping: false })
    : value.toFixed(4);
}
</script>
