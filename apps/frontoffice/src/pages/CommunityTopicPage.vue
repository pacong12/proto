<template>
  <div class="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10 space-y-5">
    <RouterLink
      to="/community?tab=discussions"
      class="text-xs text-muted-foreground hover:text-foreground"
    >
      &larr; {{ t('communityBack') }}
    </RouterLink>

    <p v-if="loading" class="text-sm text-muted-foreground text-center py-10">…</p>
    <p v-else-if="!detail" class="text-sm text-muted-foreground text-center py-10">
      {{ t('communityTopicMissing') }}
    </p>

    <template v-else>
      <article class="rounded-2xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-start justify-between gap-3">
          <h1 class="text-lg font-bold text-foreground break-words">{{ detail.topic.title }}</h1>
          <CommunityPostMenu
            :id="detail.topic.id"
            :wallet="wallet"
            :moderator="viewer?.moderator ?? false"
            kind="topics"
            :author-address="detail.topic.author.address"
            :author-is-moderator="detail.topic.author.moderator"
            @remove="removeTopic"
            @error="(msg) => (error = msg)"
          />
        </div>
        <CommunityAuthorLine :author="detail.topic.author" :at="detail.topic.createdAt" />
        <p class="text-sm text-foreground whitespace-pre-wrap break-words">
          {{ detail.topic.body }}
        </p>
      </article>

      <h2 class="text-sm font-semibold text-foreground">
        {{ t('communityReplies', { count: String(detail.replies.length) }) }}
      </h2>
      <ul class="space-y-2">
        <li
          v-for="reply in detail.replies"
          :key="reply.id"
          class="rounded-2xl border border-border bg-card p-4 space-y-1"
        >
          <div class="flex items-center justify-between gap-2">
            <CommunityAuthorLine :author="reply.author" :at="reply.createdAt" />
            <CommunityPostMenu
              :id="reply.id"
              :wallet="wallet"
              :moderator="viewer?.moderator ?? false"
              kind="replies"
              :author-address="reply.author.address"
              :author-is-moderator="reply.author.moderator"
              @remove="removeReply(reply.id)"
              @error="(msg) => (error = msg)"
            />
          </div>
          <p class="text-sm text-foreground whitespace-pre-wrap break-words">
            {{ reply.content }}
          </p>
        </li>
      </ul>

      <div class="rounded-2xl border border-border bg-card p-4 space-y-2">
        <p v-if="error" class="text-xs text-red-400">{{ error }}</p>
        <div v-if="!wallet" class="flex items-center justify-between gap-3">
          <span class="text-xs text-muted-foreground">{{ t('communityConnectToPost') }}</span>
          <Button size="sm" @click="connectWallet()">{{ t('connectWallet') }}</Button>
        </div>
        <form v-else class="space-y-2" @submit.prevent="sendReply">
          <textarea
            v-model="draft"
            rows="3"
            :maxlength="COMMUNITY_REPLY_MAX"
            :placeholder="t('communityReplyPlaceholder')"
            class="w-full resize-y rounded-xl border border-border bg-black px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <div class="flex items-center justify-between gap-2">
            <span v-if="!viewer" class="text-[11px] text-muted-foreground">
              {{ t('communitySignHint') }}
            </span>
            <Button type="submit" size="sm" class="ml-auto" :disabled="!draft.trim() || posting">
              {{ t('communityReply') }}
            </Button>
          </div>
        </form>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { COMMUNITY_REPLY_MAX, type CommunityTopicDetail } from '@goton/shared-types';
import { Button } from '@/components/ui/button';
import CommunityAuthorLine from '@/components/community/CommunityAuthorLine.vue';
import CommunityPostMenu from '@/components/community/CommunityPostMenu.vue';
import { useCommunityViewer } from '@/composables/useCommunity';
import { useWallet } from '@/composables/useWallet';
import { communityErrorMessage, fetchTopic, postReply, removePost } from '@/lib/community';
import { useI18n } from '@/lib/i18n';

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const router = useRouter();
const { account, connectWallet } = useWallet();
const wallet = computed(() => account.value ?? undefined);
const { viewer, refresh } = useCommunityViewer(wallet);

const detail = ref<CommunityTopicDetail | null>(null);
const loading = ref(true);
const posting = ref(false);
const draft = ref('');
const error = ref<string | null>(null);

async function load(): Promise<void> {
  loading.value = true;
  try {
    detail.value = await fetchTopic(Number(props.id));
  } catch {
    detail.value = null;
  } finally {
    loading.value = false;
  }
}

async function sendReply(): Promise<void> {
  const text = draft.value.trim();
  if (!wallet.value || !detail.value || !text) return;
  posting.value = true;
  error.value = null;
  try {
    const created = await postReply(wallet.value, detail.value.topic.id, text);
    detail.value = { ...detail.value, replies: [...detail.value.replies, created] };
    draft.value = '';
    void refresh();
  } catch (e) {
    error.value = communityErrorMessage(e);
  } finally {
    posting.value = false;
  }
}

async function removeTopic(): Promise<void> {
  if (!wallet.value || !detail.value) return;
  try {
    await removePost(wallet.value, 'topics', detail.value.topic.id);
    await router.push('/community?tab=discussions');
  } catch (e) {
    error.value = communityErrorMessage(e);
  }
}

async function removeReply(id: number): Promise<void> {
  if (!wallet.value || !detail.value) return;
  try {
    await removePost(wallet.value, 'replies', id);
    detail.value = { ...detail.value, replies: detail.value.replies.filter((r) => r.id !== id) };
  } catch (e) {
    error.value = communityErrorMessage(e);
  }
}

watch(() => props.id, load, { immediate: true });
</script>
