<template>
  <div v-if="wallet" class="flex items-center gap-2 text-[11px]">
    <button
      v-if="!reported && wallet.toLowerCase() !== authorAddress"
      type="button"
      class="text-muted-foreground hover:text-foreground cursor-pointer"
      @click="report"
    >
      {{ t('communityReport') }}
    </button>
    <span v-else-if="reported" class="text-muted-foreground">{{ t('communityReported') }}</span>
    <template v-if="moderator">
      <button
        type="button"
        class="text-red-400 hover:text-red-300 cursor-pointer"
        @click="emit('remove')"
      >
        {{ t('communityRemove') }}
      </button>
      <span v-if="muted" class="text-muted-foreground">{{ t('communityMutedDone') }}</span>
      <button
        v-else-if="!authorIsModerator"
        type="button"
        class="text-muted-foreground hover:text-foreground cursor-pointer"
        @click="mute"
      >
        {{ t('communityMute') }}
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { communityErrorMessage, muteWallet, reportPost, type CommunityKind } from '@/lib/community';
import { useI18n } from '@/lib/i18n';

const props = defineProps<{
  wallet: string | undefined;
  moderator: boolean;
  kind: CommunityKind;
  id: number;
  authorAddress: string;
  authorIsModerator: boolean;
}>();
const emit = defineEmits<{ remove: []; error: [message: string] }>();
const { t } = useI18n();
const reported = ref(false);
const muted = ref(false);

async function report(): Promise<void> {
  if (!props.wallet) return;
  try {
    await reportPost(props.wallet, props.kind, props.id);
    reported.value = true;
  } catch (e) {
    emit('error', communityErrorMessage(e));
  }
}

async function mute(): Promise<void> {
  if (!props.wallet) return;
  try {
    await muteWallet(props.wallet, props.authorAddress, 24 * 60);
    muted.value = true;
  } catch (e) {
    emit('error', communityErrorMessage(e));
  }
}
</script>
