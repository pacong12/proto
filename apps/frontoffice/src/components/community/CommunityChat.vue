<template>
  <div
    class="rounded-2xl border border-border bg-card shadow-xs flex flex-col h-[70vh] min-h-[420px]"
  >
    <div ref="scroller" class="flex-1 overflow-y-auto p-4 space-y-3" @scroll="onScroll">
      <div v-if="!chat.reachedStart.value && chat.messages.value.length >= 50" class="text-center">
        <button
          type="button"
          class="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          :disabled="chat.loadingOlder.value"
          @click="loadOlder"
        >
          {{ t('communityLoadOlder') }}
        </button>
      </div>
      <p v-if="chat.loading.value" class="text-sm text-muted-foreground text-center py-10">…</p>
      <p
        v-else-if="chat.messages.value.length === 0"
        class="text-sm text-muted-foreground text-center py-10"
      >
        {{ t('communityEmptyChat') }}
      </p>
      <div v-for="m in chat.messages.value" :key="m.id" class="group">
        <div class="flex items-center justify-between gap-2">
          <CommunityAuthorLine :author="m.author" :at="m.createdAt" time-only />
          <CommunityPostMenu
            :id="m.id"
            class="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition"
            :wallet="wallet"
            :moderator="moderator"
            kind="messages"
            :author-address="m.author.address"
            :author-is-moderator="m.author.moderator"
            @remove="chat.remove('messages', m.id)"
            @error="(msg) => (chat.error.value = msg)"
          />
        </div>
        <p class="text-sm text-foreground whitespace-pre-wrap break-words mt-0.5">
          {{ m.content }}
        </p>
      </div>
    </div>

    <div class="border-t border-border p-3 space-y-2">
      <p v-if="chat.error.value" class="text-xs text-red-400">{{ chat.error.value }}</p>
      <p v-if="mutedUntil" class="text-xs text-muted-foreground">
        {{ t('communityMuted', { time: new Date(mutedUntil).toLocaleString() }) }}
      </p>
      <div v-if="!wallet" class="flex items-center justify-between gap-3">
        <span class="text-xs text-muted-foreground">{{ t('communityConnectToPost') }}</span>
        <Button size="sm" @click="connectWallet">{{ t('connectWallet') }}</Button>
      </div>
      <form v-else class="flex items-end gap-2" @submit.prevent="send">
        <textarea
          v-model="draft"
          rows="1"
          :maxlength="COMMUNITY_MESSAGE_MAX"
          :placeholder="t('communityMessagePlaceholder')"
          class="flex-1 resize-none rounded-xl border border-border bg-black px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          @keydown.enter.exact.prevent="send"
        />
        <Button type="submit" size="sm" :disabled="!draft.trim() || chat.sending.value">
          {{ t('communitySend') }}
        </Button>
      </form>
      <p v-if="wallet && !signedIn" class="text-[11px] text-muted-foreground">
        {{ t('communitySignHint') }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { COMMUNITY_MESSAGE_MAX } from '@goton/shared-types';
import { Button } from '@/components/ui/button';
import CommunityAuthorLine from './CommunityAuthorLine.vue';
import CommunityPostMenu from './CommunityPostMenu.vue';
import { useCommunityChat } from '@/composables/useCommunity';
import { useI18n } from '@/lib/i18n';

const props = defineProps<{
  wallet: string | undefined;
  moderator: boolean;
  mutedUntil: number | null;
  signedIn: boolean;
}>();
const emit = defineEmits<{ posted: []; connect: [] }>();
const { t } = useI18n();

const walletRef = computed(() => props.wallet);
const chat = useCommunityChat(walletRef);
const draft = ref('');
const scroller = ref<HTMLElement | null>(null);
/** Follow new messages only while the reader is at the bottom. */
const atBottom = ref(true);

function onScroll(): void {
  const el = scroller.value;
  if (!el) return;
  atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
}

watch(
  () => chat.messages.value.at(-1)?.id,
  async () => {
    if (!atBottom.value) return;
    await nextTick();
    scroller.value?.scrollTo({ top: scroller.value.scrollHeight });
  },
);

async function loadOlder(): Promise<void> {
  const el = scroller.value;
  const before = el ? el.scrollHeight : 0;
  await chat.loadOlder();
  await nextTick();
  if (el) el.scrollTop = el.scrollHeight - before;
}

async function send(): Promise<void> {
  const text = draft.value.trim();
  if (!text) return;
  atBottom.value = true;
  if (await chat.send(text)) {
    draft.value = '';
    emit('posted');
  }
}

function connectWallet(): void {
  emit('connect');
}
</script>
