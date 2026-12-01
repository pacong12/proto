<template>
  <section
    class="flex flex-col items-center justify-center text-center py-16 sm:py-24 px-4 space-y-6"
    aria-labelledby="not-found-title"
  >
    <!-- 404 written in particles: they assemble the digits and scatter from the pointer. -->
    <p class="text-primary select-none">
      <ParticleShape text="404" :width="320" :height="140" />
    </p>
    <div class="space-y-2 max-w-md">
      <h1 id="not-found-title" class="text-2xl font-bold tracking-tight text-foreground">
        {{ title ?? t('notFoundTitle') }}
      </h1>
      <p class="text-sm text-muted-foreground leading-relaxed">{{ body ?? t('notFoundBody') }}</p>
      <p class="text-xs font-mono text-muted-foreground/80 break-all">{{ route.fullPath }}</p>
    </div>
    <div class="flex flex-wrap items-center justify-center gap-3">
      <RouterLink :to="homeTo ?? '/launchpad'" :class="buttonVariants()">
        <Home />
        {{ homeLabel ?? t('notFoundHome') }}
      </RouterLink>
      <button type="button" :class="buttonVariants({ variant: 'outline' })" @click="goBack">
        <ArrowLeft />
        {{ t('notFoundBack') }}
      </button>
      <a
        :href="docsUrl"
        target="_blank"
        rel="noopener noreferrer"
        :class="buttonVariants({ variant: 'ghost' })"
      >
        <BookOpen />
        {{ t('notFoundDocs') }}
      </a>
    </div>
  </section>
</template>

<script setup lang="ts">
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ArrowLeft, BookOpen, Home } from 'lucide-vue-next';
import { buttonVariants } from '@/components/ui/button';
import { ParticleShape } from '@/components/motion';
import { useI18n } from '@/lib/i18n';
import { resolveDocsUrl } from '@/lib/site';

/** Unknown routes use the defaults; a known route whose content is missing names what is. */
defineProps<{
  title?: string;
  body?: string;
  homeTo?: string;
  homeLabel?: string;
}>();

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const docsUrl = resolveDocsUrl();

function goBack(): void {
  if (window.history.length > 1) router.back();
  else router.push('/launchpad');
}
</script>
