<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-3">
      <p class="text-sm text-muted-foreground">{{ t('communityDiscussionsIntro') }}</p>
      <Button v-if="wallet && !composing" size="sm" @click="composing = true">
        {{ t('communityNewTopic') }}
      </Button>
      <Button v-else-if="!wallet" size="sm" @click="emit('connect')">
        {{ t('connectWallet') }}
      </Button>
    </div>

    <form
      v-if="composing"
      class="rounded-2xl border border-border bg-card p-4 space-y-3"
      @submit.prevent="submit"
    >
      <input
        v-model="title"
        :maxlength="COMMUNITY_TOPIC_TITLE_MAX"
        :placeholder="t('communityTopicTitle')"
        class="w-full rounded-xl border border-border bg-black px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
      />
      <textarea
        v-model="body"
        rows="5"
        :maxlength="COMMUNITY_TOPIC_BODY_MAX"
        :placeholder="t('communityTopicBody')"
        class="w-full resize-y rounded-xl border border-border bg-black px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
      />
      <p v-if="error" class="text-xs text-red-400">{{ error }}</p>
      <p v-if="!signedIn" class="text-[11px] text-muted-foreground">
        {{ t('communitySignHint') }}
      </p>
      <div class="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" @click="composing = false">
          {{ t('communityCancel') }}
        </Button>
        <Button type="submit" size="sm" :disabled="!canSubmit || posting">
          {{ t('communityPostTopic') }}
        </Button>
      </div>
    </form>

    <p v-if="loading" class="text-sm text-muted-foreground text-center py-10">…</p>
    <p v-else-if="topics.length === 0" class="text-sm text-muted-foreground text-center py-10">
      {{ t('communityNoTopics') }}
    </p>
    <ul v-else class="space-y-2">
      <li v-for="topic in topics" :key="topic.id">
        <RouterLink
          :to="`/community/t/${topic.id}`"
          class="block rounded-2xl border border-border bg-card p-4 hover:border-foreground/30 transition"
        >
          <p class="text-sm font-semibold text-foreground break-words">{{ topic.title }}</p>
          <p class="text-xs text-muted-foreground line-clamp-2 mt-1 break-words">
            {{ topic.body }}
          </p>
          <div class="flex items-center justify-between gap-2 mt-2">
            <CommunityAuthorLine :author="topic.author" :at="topic.lastActivityAt" />
            <span class="text-xs text-muted-foreground shrink-0">
              {{ t('communityReplies', { count: String(topic.replyCount) }) }}
            </span>
          </div>
        </RouterLink>
      </li>
    </ul>
    <div v-if="hasMore" class="text-center">
      <Button variant="ghost" size="sm" :disabled="loading" @click="loadMore">
        {{ t('communityLoadMore') }}
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  COMMUNITY_TOPIC_BODY_MAX,
  COMMUNITY_TOPIC_TITLE_MAX,
  COMMUNITY_TOPIC_TITLE_MIN,
  type CommunityTopic,
} from '@goton/shared-types';
import { Button } from '@/components/ui/button';
import CommunityAuthorLine from './CommunityAuthorLine.vue';
import { communityErrorMessage, fetchTopics, postTopic } from '@/lib/community';
import { useI18n } from '@/lib/i18n';

const PAGE = 30;
const props = defineProps<{ wallet: string | undefined; signedIn: boolean }>();
const emit = defineEmits<{ posted: []; connect: [] }>();
const { t } = useI18n();
const router = useRouter();

const topics = ref<CommunityTopic[]>([]);
const loading = ref(true);
const hasMore = ref(false);
const composing = ref(false);
const posting = ref(false);
const title = ref('');
const body = ref('');
const error = ref<string | null>(null);

const canSubmit = computed(
  () => title.value.trim().length >= COMMUNITY_TOPIC_TITLE_MIN && body.value.trim().length > 0,
);

async function load(offset: number): Promise<void> {
  loading.value = true;
  try {
    const page = await fetchTopics(offset, PAGE);
    topics.value = offset === 0 ? page : [...topics.value, ...page];
    hasMore.value = page.length === PAGE;
  } catch {
    hasMore.value = false;
  } finally {
    loading.value = false;
  }
}

function loadMore(): void {
  void load(topics.value.length);
}

async function submit(): Promise<void> {
  if (!props.wallet || !canSubmit.value) return;
  posting.value = true;
  error.value = null;
  try {
    const topic = await postTopic(props.wallet, title.value, body.value);
    emit('posted');
    await router.push(`/community/t/${topic.id}`);
  } catch (e) {
    error.value = communityErrorMessage(e);
  } finally {
    posting.value = false;
  }
}

onMounted(() => void load(0));
</script>
