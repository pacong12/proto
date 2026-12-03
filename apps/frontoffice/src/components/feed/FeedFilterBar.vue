<template>
  <div
    class="sticky top-16 z-30 -mx-1 px-1 py-2 flex flex-col md:flex-row md:items-center justify-between gap-2 bg-background/80 backdrop-blur-xl border-b border-border/60"
  >
    <Tabs v-model="filter" class="w-auto min-w-0 md:flex-1">
      <TabsList
        class="text-sm overflow-x-auto no-scrollbar gap-1 w-auto justify-start border-0 rounded-none bg-transparent p-0 h-auto"
      >
        <TabsTrigger
          v-for="flt in tabs"
          :key="flt.key"
          :value="flt.key"
          class="relative rounded-full px-3.5 py-1.5 text-muted-foreground hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-primary-foreground"
        >
          <!-- One pill shared by every tab: it slides to the active one. -->
          <motion.span
            v-if="filter === flt.key"
            layout-id="feed-tab-pill"
            class="absolute inset-0 rounded-full bg-primary"
            :transition="{ type: 'spring', stiffness: 500, damping: 38 }"
          />
          <span class="relative">{{ flt.label }}</span>
        </TabsTrigger>
      </TabsList>
    </Tabs>

    <!-- Chain filter: a segmented control with its own sliding pill -->
    <div
      class="inline-flex items-center gap-0.5 p-0.5 rounded-full border border-border bg-card text-xs self-start md:self-auto shrink-0 overflow-x-auto no-scrollbar max-w-full"
      role="group"
      aria-label="Chain"
    >
      <button
        v-for="chainOpt in chains"
        :key="chainOpt.key"
        type="button"
        class="relative h-7 inline-flex items-center gap-1.5 px-2.5 rounded-full font-medium whitespace-nowrap transition-colors cursor-pointer"
        :class="
          chain === chainOpt.key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
        "
        :aria-pressed="chain === chainOpt.key"
        @click="chain = chainOpt.key"
      >
        <motion.span
          v-if="chain === chainOpt.key"
          layout-id="feed-chain-pill"
          class="absolute inset-0 rounded-full bg-muted ring-1 ring-border"
          :transition="{ type: 'spring', stiffness: 500, damping: 38 }"
        />
        <!-- Overlapping chain icons for All Chains, or a single icon -->
        <span
          v-if="chainOpt.icons.length > 1"
          class="relative inline-flex items-center -space-x-1.5 shrink-0"
        >
          <img
            v-for="(ic, icIdx) in chainOpt.icons"
            :key="ic"
            :src="ic"
            alt=""
            class="w-3.5 h-3.5 object-contain rounded-full border border-background bg-background"
            :style="{ zIndex: chainOpt.icons.length - icIdx }"
          />
        </span>
        <img
          v-else
          :src="chainOpt.icons[0]"
          alt=""
          class="relative w-3.5 h-3.5 object-contain rounded-full shrink-0"
        />
        <span class="relative">{{ chainOpt.label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { motion } from 'motion-v';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { FeedFilterType } from '@/composables/useFeed';

/** The feed's tabs (all, following, targets, ...) and its chain filter. */
defineProps<{
  tabs: ReadonlyArray<{ key: FeedFilterType; label: string }>;
  chains: ReadonlyArray<{ key: string; label: string; icons: string[] }>;
}>();
const filter = defineModel<FeedFilterType>('filter', { required: true });
const chain = defineModel<string>('chain', { required: true });
</script>
