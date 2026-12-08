<template>
  <!-- Profile Hero: Hybrid Twitter Cover Banner x Web3 Identity Card -->
  <motion.div
    class="rounded-3xl border border-border bg-card overflow-hidden font-sans"
    :initial="{ opacity: 0, y: 14 }"
    :animate="{ opacity: 1, y: 0 }"
    :transition="{ type: 'spring', stiffness: 160, damping: 22 }"
  >
    <!-- 1. Ambient Banner -->
    <div
      class="bg-card relative overflow-hidden border-b border-border group"
      :class="[
        isOwnProfile ? 'cursor-pointer' : '',
        // Without a banner there is nothing to show: a short band, not a tall empty box.
        'h-28 sm:h-44',
      ]"
      @click="isOwnProfile && emit('edit')"
    >
      <img
        v-if="resolvedBannerUrl"
        :src="resolvedBannerUrl"
        alt="Cover Banner"
        class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <!-- No banner yet: the brand liquid, so every profile opens with some life -->
      <LiquidCanvas v-else :intensity="0.9" />

      <div
        v-if="isOwnProfile"
        class="absolute inset-0 bg-background/50 backdrop-blur-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none"
        title="Update header banner"
      >
        <span
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-card text-foreground shadow-xs border border-border pointer-events-auto"
        >
          <Camera class="w-3.5 h-3.5 text-primary" />
          Update Banner
        </span>
      </div>
    </div>

    <!-- 2. Profile Details & Avatar Overlay -->
    <div class="px-5 pb-5 sm:px-7 sm:pb-7 pt-0 space-y-4 relative z-30">
      <div
        class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-14 relative z-30"
      >
        <!-- Avatar -->
        <motion.div
          class="avatar-wrap relative z-30 shrink-0 rounded-full p-[5px] shadow-[0_8px_30px_-8px_rgba(231,35,159,0.55)]"
          :initial="{ opacity: 0, scale: 0.7 }"
          :animate="{ opacity: 1, scale: 1 }"
          :transition="{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }"
          :while-hover="{ scale: 1.04 }"
        >
          <div
            class="relative z-30 group w-20 h-20 sm:w-28 sm:h-28 rounded-full ring-2 ring-card bg-card overflow-hidden shrink-0 shadow-xl"
            :class="isOwnProfile ? 'cursor-pointer' : ''"
            @click="isOwnProfile && emit('edit')"
          >
            <img
              v-if="resolvedAvatarUrl"
              :src="resolvedAvatarUrl"
              :alt="profileData.displayName"
              class="w-full h-full object-cover rounded-full"
            />
            <Jazzicon
              v-else
              :address="profileAddress || '0x0000000000000000000000000000000000000000'"
              :size="112"
              class="w-full h-full rounded-full"
            />
            <div
              v-if="isOwnProfile"
              class="absolute inset-0 rounded-full bg-background/50 backdrop-blur-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              title="Update profile photo"
            >
              <Camera class="w-6 h-6 text-foreground" />
            </div>
          </div>
        </motion.div>

        <!-- Action Buttons (Top Right of Profile) -->
        <div class="flex flex-wrap items-center gap-2 self-start sm:self-end">
          <Button
            v-if="!isOwnProfile && profileAddress"
            :variant="stats.isFollowing ? 'outline' : 'default'"
            size="sm"
            class="h-9 min-w-24 px-4 text-xs font-bold cursor-pointer rounded-full transition-transform active:scale-95"
            :disabled="busy"
            @click="onFollow"
          >
            {{ stats.isFollowing ? t('followingAction') : t('followAction') }}
          </Button>
          <Button
            v-if="isOwnProfile"
            variant="outline"
            size="sm"
            class="h-9 px-4 text-xs font-semibold gap-1.5 border-border hover:bg-muted text-foreground cursor-pointer rounded-full transition-transform active:scale-95"
            @click="emit('edit')"
          >
            <Edit3 class="w-3.5 h-3.5" />
            Edit Profile
          </Button>
          <ProfileReferralCard v-if="isOwnProfile && profileAddress" :wallet="profileAddress" />

          <Button
            variant="default"
            size="sm"
            class="h-9 px-4 text-xs font-semibold gap-1.5 font-bold cursor-pointer rounded-full transition-transform active:scale-95"
            @click="emit('share')"
          >
            <Share2 class="w-3.5 h-3.5" />
            {{ copiedShare ? t('addressCopied') : t('shareProfile') }}
          </Button>
        </div>
      </div>

      <!-- Identity & Bio -->
      <motion.div
        class="space-y-2 pt-1"
        :initial="{ opacity: 0, y: 10 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="{ type: 'spring', stiffness: 200, damping: 22, delay: 0.18 }"
      >
        <div class="flex items-center gap-2 flex-wrap">
          <h1
            class="text-xl sm:text-3xl font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere]"
          >
            {{
              profileData.displayName ||
              (profileAddress ? getUserIdentity(profileAddress).displayName : 'Anonymous Creator')
            }}
          </h1>
        </div>

        <p class="text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap">
          <span
            >@{{
              profileAddress
                ? (getHandle(profileAddress) ?? getUserIdentity(profileAddress).name)
                : 'not-connected'
            }}</span
          >
          <span
            v-if="profileAddress"
            class="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
            >{{ shortenAddress(profileAddress, 6, 4) }}</span
          >
        </p>

        <!-- Followers / following -->
        <div v-if="profileAddress" class="flex items-center gap-4 text-sm">
          <button
            type="button"
            class="inline-flex items-baseline gap-1 hover:underline underline-offset-2 cursor-pointer"
            @click="openList('followers')"
          >
            <span class="font-bold text-foreground tabular-nums"
              ><AnimatedNumber :value="stats.followers" :format="formatCount"
            /></span>
            <span class="text-muted-foreground"> {{ t('followersLabel') }}</span>
          </button>
          <button
            type="button"
            class="inline-flex items-baseline gap-1 hover:underline underline-offset-2 cursor-pointer"
            @click="openList('following')"
          >
            <span class="font-bold text-foreground tabular-nums"
              ><AnimatedNumber :value="stats.following" :format="formatCount"
            /></span>
            <span class="text-muted-foreground"> {{ t('followingLabel') }}</span>
          </button>
          <span v-if="followError" class="text-xs text-rose-500">{{ followError }}</span>
        </div>

        <p class="text-sm sm:text-base text-foreground/90 max-w-2xl font-sans leading-relaxed">
          {{
            profileData.bio ||
            'Non-custodial creator and alpha trader on Goton multi-chain launchpad.'
          }}
        </p>

        <!-- Metadata Ribbon: Social Handles & Block Explorer -->
        <div class="flex items-center gap-2 pt-1 text-xs text-muted-foreground flex-wrap">
          <a
            v-if="profileData.twitter"
            :href="`https://x.com/${profileData.twitter}`"
            target="_blank"
            rel="noopener noreferrer"
            class="social-chip"
          >
            <svg class="h-3 w-3 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
              />
            </svg>
            <span>@{{ profileData.twitter }}</span>
          </a>
          <a
            v-if="profileData.telegram"
            :href="`https://t.me/${profileData.telegram}`"
            target="_blank"
            rel="noopener noreferrer"
            class="social-chip"
          >
            <Send class="w-3 h-3" />
            <span>t.me/{{ profileData.telegram }}</span>
          </a>
          <a
            v-if="profileAddress"
            :href="`${activeNetwork.blockExplorer}/address/${profileAddress}`"
            target="_blank"
            rel="noopener noreferrer"
            class="social-chip"
          >
            <span>{{ t('explorer') }}</span>
            <ExternalLink class="w-3 h-3" />
          </a>
        </div>
      </motion.div>
    </div>

    <Dialog v-model:open="listOpen">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {{ listDirection === 'followers' ? t('followersLabel') : t('followingLabel') }}
          </DialogTitle>
        </DialogHeader>
        <p v-if="listRows.length === 0" class="py-6 text-center text-sm text-muted-foreground">
          {{ listDirection === 'followers' ? t('noFollowers') : t('noFollowing') }}
        </p>
        <ul v-else class="max-h-80 overflow-y-auto -mx-2">
          <li v-for="row in listRows" :key="row.address">
            <RouterLink
              :to="profilePath(row.address)"
              class="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-muted transition"
              @click="listOpen = false"
            >
              <Jazzicon :address="row.address" :size="32" class="rounded-full shrink-0" />
              <div class="min-w-0">
                <span class="block text-sm font-bold text-foreground truncate">
                  {{ row.identity.displayName }}
                </span>
                <span class="block text-xs text-muted-foreground">
                  {{ shortenAddress(row.address) }}
                </span>
              </div>
            </RouterLink>
          </li>
        </ul>
      </DialogContent>
    </Dialog>
  </motion.div>
</template>

<script setup lang="ts">
import { getHandle, profilePath } from '@/composables/useProfiles';
import { ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { motion } from 'motion-v';
import { Camera, Edit3, Share2, ExternalLink, Send } from 'lucide-vue-next';
import AnimatedNumber from '@/components/ui/AnimatedNumber.vue';
import LiquidCanvas from '@/components/fx/LiquidCanvas.vue';
import { useI18n } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Jazzicon } from '@/components/ui/avatar';
import { shortenAddress } from '@/lib/utils';
import { getUserIdentity } from '@/lib/username';
import type { ProfileStorageData } from './types';
import ProfileReferralCard from './ProfileReferralCard.vue';
import type { NetworkConfig } from '@goton/shared-types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFollows, type FollowRow } from '@/composables/useFollows';
import { useWallet } from '@/composables/useWallet';

const { t } = useI18n();
const formatCount = (v: number) => Math.round(v).toLocaleString();

const props = defineProps<{
  profileAddress: string | null;
  isOwnProfile: boolean;
  profileData: ProfileStorageData;
  resolvedAvatarUrl: string;
  resolvedBannerUrl?: string;
  activeNetwork: NetworkConfig;
  copiedShare: boolean;
}>();

const emit = defineEmits<{
  (e: 'edit'): void;
  (e: 'share'): void;
}>();

const { account, openWallet } = useWallet();
const { stats, busy, error: followError, load, toggle, list } = useFollows();

watch(
  () => [props.profileAddress, account.value] as const,
  ([address, viewer]) => {
    if (address) void load(address, viewer);
  },
  { immediate: true },
);

async function onFollow() {
  if (!props.profileAddress) return;
  if (!account.value) {
    await openWallet();
    return;
  }
  await toggle(props.profileAddress, account.value);
}

const listOpen = ref(false);
const listDirection = ref<'followers' | 'following'>('followers');
const listRows = ref<FollowRow[]>([]);
async function openList(direction: 'followers' | 'following') {
  if (!props.profileAddress) return;
  listDirection.value = direction;
  listRows.value = [];
  listOpen.value = true;
  listRows.value = await list(props.profileAddress, direction);
}
</script>

<style scoped>
/* A brand gradient ring around the avatar; it turns slowly while the pointer is on it */
.avatar-wrap {
  isolation: isolate;
  overflow: hidden;
}
.avatar-wrap::before {
  content: '';
  position: absolute;
  inset: -50%;
  z-index: -1;
  background: conic-gradient(from 0deg, #e7239f, #b05cff, #0ea5e9, #e7239f);
  animation: avatar-spin 6s linear infinite;
  animation-play-state: paused;
}
.avatar-wrap:hover::before {
  animation-play-state: running;
}
@keyframes avatar-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .avatar-wrap::before {
    animation: none;
  }
}
.social-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border-radius: 9999px;
  border: 1px solid var(--border);
  padding: 0.25rem 0.65rem;
  font-weight: 500;
  transition:
    color 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}
.social-chip:hover {
  color: var(--foreground);
  border-color: rgba(231, 35, 159, 0.5);
  transform: translateY(-1px);
}
</style>
