<template>
  <header class="space-y-4 pb-2 border-b border-border/80">
    <!-- Top Row: Back Navigation + Action Buttons -->
    <div class="flex items-center justify-between gap-3 text-xs">
      <RouterLink
        to="/launchpad"
        class="text-muted-foreground hover:text-foreground transition inline-flex items-center gap-1.5 font-medium group min-w-0"
      >
        <ChevronLeft class="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
        <span class="whitespace-nowrap">{{ t('allMarkets') }}</span>
        <!-- The name is the page title right below; on a phone the crumb only needs the way back. -->
        <span class="hidden sm:inline text-muted-foreground/40">/</span>
        <span class="hidden sm:inline text-foreground font-bold truncate min-w-0">{{
          currentToken.name
        }}</span>
      </RouterLink>

      <!-- Top Action Controls (Callout, Share, Copy Link) -->
      <div class="flex items-center gap-2 shrink-0">
        <!-- Callout Button (pump.fun style) -->
        <Button
          variant="outline"
          size="sm"
          class="h-7 px-2.5 text-xs font-bold gap-1 rounded-xl border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 cursor-pointer shadow-2xs"
          @click="$emit('openCallModal')"
        >
          <Megaphone class="w-3.5 h-3.5" />
          <span class="hidden sm:inline">Call ${{ currentToken.symbol }}</span>
          <span class="sm:hidden">{{ t('call') }}</span>
        </Button>

        <!-- Price / market-cap alert -->
        <PriceAlertPopover
          :token="currentToken.address"
          :chain-id="tokenNetwork.chainId"
          :price-usd="currentMarketData.priceUsd"
          :market-cap-usd="currentMarketData.marketCapUsd"
          :account="account"
        />

        <!-- Share to X Button -->
        <Button
          variant="outline"
          size="sm"
          class="h-7 px-2.5 text-xs font-bold gap-1 rounded-xl border-border cursor-pointer"
          @click="$emit('shareToX')"
        >
          <svg class="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
            <path
              d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
            />
          </svg>
          <span class="hidden sm:inline">{{ t('share') }}</span>
        </Button>

        <!-- Copy Link Button -->
        <Button
          variant="outline"
          size="sm"
          class="h-7 px-2.5 text-xs font-bold gap-1 rounded-xl border-border cursor-pointer"
          @click="$emit('copyTokenLink')"
        >
          <Check v-if="linkCopied" class="w-3 h-3 text-emerald-500" />
          <Copy v-else class="w-3 h-3" />
          <span class="hidden sm:inline">{{
            linkCopied ? t('pnlLinkCopied') : t('pnlCopyLink')
          }}</span>
        </Button>

        <!-- Save the token's share card (with the viewer's referral code in its QR) -->
        <Button
          variant="outline"
          size="sm"
          class="h-7 px-2.5 text-xs font-bold gap-1 rounded-xl border-border cursor-pointer"
          :disabled="savingCard"
          @click="saveCard"
        >
          <Download class="w-3 h-3" />
          <span class="hidden sm:inline">{{ t('tokenCardSave') }}</span>
        </Button>
      </div>
    </div>

    <!-- Main Identity & Live Figure Row -->
    <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
      <!-- Left: Artwork + Titles + Metadata Byline -->
      <div class="flex items-start gap-4 min-w-0">
        <div class="relative shrink-0">
          <OptimizedImage
            :src="currentToken.logo"
            :alt="currentToken.name"
            :fallback-text="currentToken.symbol"
            :width="64"
            :height="64"
            class="rounded-2xl border border-border object-cover ring-2 ring-border shadow-xs shrink-0 w-14 h-14 sm:w-16 sm:h-16"
          />
          <img
            :src="getChainIcon(tokenNetwork)"
            :alt="tokenNetwork.name"
            :title="tokenNetwork.name"
            class="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-black bg-black object-contain shadow-xs"
          />
        </div>
        <div class="min-w-0 space-y-1">
          <div class="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            <h1
              class="text-display font-extrabold font-sans tracking-tight text-foreground truncate"
            >
              {{ currentToken.name }}
            </h1>
            <span class="text-sm sm:text-base font-bold text-muted-foreground">
              ${{ currentToken.symbol }}
            </span>
            <OfficialTokenBadge :token="currentToken" />
            <!-- Pin / Star Watchlist Button (Pons style) -->
            <button
              type="button"
              class="min-w-6 min-h-6 inline-flex items-center justify-center p-1 rounded-lg transition-transform hover:scale-110 cursor-pointer select-none"
              :class="
                isPinned(currentToken.address)
                  ? 'text-amber-400'
                  : 'text-muted-foreground/35 hover:text-amber-400'
              "
              :title="isPinned(currentToken.address) ? t('unpinCoin') : t('pinToWatchlist')"
              @click.stop="$emit('togglePin', currentToken.address)"
            >
              <Star
                class="w-4 h-4"
                :class="isPinned(currentToken.address) ? 'fill-amber-400 text-amber-400' : ''"
              />
            </button>
            <!-- In-pool launches (Arc) trade in their Uniswap v4 pool from the start: no curve. -->
            <Badge
              v-if="currentToken.version === 'v4'"
              variant="outline"
              class="text-xs h-5 px-1.5 border-border font-medium"
              :title="t('inPoolLiveHint')"
            >
              {{ t('livePool') }}
            </Badge>
            <Badge
              v-else
              :variant="currentMarketData.isGraduated ? 'default' : 'outline'"
              class="text-xs h-5 px-1.5 border-border font-medium"
            >
              {{ currentMarketData.isGraduated ? 'Graduated' : 'Bonding Curve' }}
            </Badge>
            <!-- Community takeover: the creator share is paid to someone other than the creator. -->
            <TooltipProvider v-if="isCommunity" :delay-duration="150">
              <Tooltip>
                <TooltipTrigger as-child>
                  <Badge
                    variant="outline"
                    class="text-xs h-5 px-1.5 border-border font-medium gap-1 cursor-help"
                  >
                    <Users class="w-3 h-3" />
                    {{ t('ctoCommunityBadge') }}
                    <Lock v-if="isRecipientLocked" class="w-3 h-3" />
                  </Badge>
                </TooltipTrigger>
                <TooltipContent side="bottom" class="max-w-xs text-xs space-y-1">
                  <p>{{ t('ctoCommunityBadgeHint') }}</p>
                  <p v-if="communityRecipient" class="font-mono text-muted-foreground">
                    {{ shortenAddress(communityRecipient) }}
                  </p>
                  <p v-if="isRecipientLocked" class="font-semibold">
                    {{ t('ctoCommunityBadgeLocked') }}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          <!-- A different token using the GOTON name or ticker: point to the real one. -->
          <p
            v-if="impostorOf"
            class="text-xs sm:text-sm rounded-lg px-3 py-2 bg-amber-500/10 text-amber-700 dark:text-amber-300 max-w-2xl"
          >
            {{ t('notOfficialTokenBanner', { chain: impostorOf.chainName }) }}
            <RouterLink :to="`/token/${impostorOf.address}`" class="font-mono underline">
              {{ shortenAddress(impostorOf.address) }}
            </RouterLink>
          </p>

          <!-- 1-2 Line Token Description -->
          <p
            v-if="currentToken.description"
            class="text-xs sm:text-sm text-muted-foreground font-sans line-clamp-2 max-w-2xl leading-relaxed"
          >
            {{ currentToken.description }}
          </p>

          <!-- Metadata Byline (Pons-style clean strip) -->
          <div
            class="flex items-center gap-2 flex-wrap text-xs font-sans text-muted-foreground pt-0.5"
          >
            <span v-if="currentToken.deployer" class="inline-flex items-center gap-1">
              <span>by</span>
              <RouterLink
                :to="userIdentity(currentToken.deployer).path"
                class="hover:text-foreground hover:underline transition text-foreground font-bold"
                :title="currentToken.deployer"
              >
                {{ userIdentity(currentToken.deployer).at }}
              </RouterLink>
            </span>
            <span class="text-muted-foreground/50">·</span>
            <span class="text-xs">{{ formatRelativeTime(currentToken.createdAt) }}</span>
            <span class="text-muted-foreground/50">·</span>
            <span class="text-xs text-muted-foreground font-semibold">
              {{ currencySymbol }} pair
            </span>
            <span class="text-muted-foreground/50">·</span>
            <!-- Contract Address Pill -->
            <button
              type="button"
              class="inline-flex items-center gap-1 hover:text-foreground transition cursor-pointer text-xs"
              :title="t('copyContractAddress')"
              @click="$emit('copyAddress', currentToken.address)"
            >
              <span>{{ shortenAddress(currentToken.address, 6, 4) }}</span>
              <Check v-if="copied" class="w-3 h-3 text-emerald-500" />
              <Copy v-else class="w-3 h-3" />
            </button>
            <a
              v-if="explorerUrl"
              :href="`${explorerUrl}/token/${currentToken.address}`"
              target="_blank"
              rel="noopener noreferrer"
              class="min-w-6 min-h-6 inline-flex items-center justify-center hover:text-foreground transition p-0.5"
              :title="t('viewOnExplorer')"
            >
              <ExternalLink class="w-3.5 h-3.5" />
            </a>

            <!-- IPFS Gateway link -->
            <a
              v-if="currentToken.logo && currentToken.logo.startsWith('ipfs://')"
              :href="`https://ipfs.filebase.io/ipfs/${currentToken.logo.replace('ipfs://', '')}`"
              target="_blank"
              rel="noopener noreferrer"
              class="min-w-6 min-h-6 inline-flex items-center justify-center text-muted-foreground hover:text-foreground p-0.5 transition"
              :title="t('viewImageIpfs')"
            >
              <svg
                class="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
                />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
            </a>

            <!-- Socials -->
            <a
              v-if="safeUrl(currentToken.socials?.twitter)"
              :href="safeUrl(currentToken.socials?.twitter)"
              target="_blank"
              rel="noopener noreferrer"
              class="hover:text-foreground transition p-0.5"
              :title="t('twitterX')"
            >
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
                />
              </svg>
            </a>
            <a
              v-if="safeUrl(currentToken.socials?.telegram)"
              :href="safeUrl(currentToken.socials?.telegram)"
              target="_blank"
              rel="noopener noreferrer"
              class="hover:text-foreground transition p-0.5"
              :title="t('telegram')"
            >
              <Send class="w-3.5 h-3.5" />
            </a>
            <a
              v-if="safeUrl(currentToken.socials?.website)"
              :href="safeUrl(currentToken.socials?.website)"
              target="_blank"
              rel="noopener noreferrer"
              class="hover:text-foreground transition p-0.5"
              :title="t('website')"
            >
              <Globe class="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { userIdentity } from '@/composables/useProfiles';
import { RouterLink } from 'vue-router';
import {
  ChevronLeft,
  Megaphone,
  Copy,
  Check,
  Star,
  ExternalLink,
  Send,
  Globe,
  Users,
  Lock,
  Download,
} from 'lucide-vue-next';
import { computed, ref, toRef } from 'vue';
import { API_BASE_URL } from '@/lib/api-client';
import { referralCode } from '@/lib/referral';
import { toast } from '@/components/ui/sonner';
import { useI18n } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useCommunityRedirect } from '@/composables/useCommunityRedirect';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import PriceAlertPopover from './PriceAlertPopover.vue';
import OfficialTokenBadge from '@/components/ui/OfficialTokenBadge.vue';
import { mainOfficialToken, officialTokenStatus } from '@/lib/official-token';
import { shortenAddress, formatRelativeTime, getChainIcon } from '@/lib/utils';
import type { LaunchedTokenEntity, TokenMarketData, NetworkConfig } from '@goton/shared-types';

interface Props {
  currentToken: LaunchedTokenEntity;
  currentMarketData: TokenMarketData;
  currencySymbol?: string;
  tokenNetwork: NetworkConfig;
  explorerUrl?: string;
  linkCopied?: boolean;
  copied?: boolean;
  isPinned: (address: string) => boolean;
  account?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  currencySymbol: 'ETH',
  explorerUrl: '',
  linkCopied: false,
  copied: false,
});

/** The main $GOTON, when this page is a different token using the GOTON name or ticker. */
const impostorOf = computed(() =>
  officialTokenStatus(props.currentToken) === 'impostor' ? mainOfficialToken() : null,
);

const { t } = useI18n();

const savingCard = ref(false);
/** Downloads the token's share card; its QR carries the viewer's referral code when connected. */
async function saveCard() {
  savingCard.value = true;
  try {
    const code = props.account ? referralCode(props.account) : null;
    const url = `${API_BASE_URL}/api/tokens/${props.currentToken.address.toLowerCase()}/card.png${
      code ? `?ref=${encodeURIComponent(code)}` : ''
    }`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blobUrl = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `goton-${props.currentToken.symbol.toLowerCase()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch {
    toast.error(t('pnlImageFailed'));
  } finally {
    savingCard.value = false;
  }
}

const {
  isCommunity,
  isLocked: isRecipientLocked,
  recipient: communityRecipient,
} = useCommunityRedirect(
  toRef(() => props.currentToken.address),
  toRef(() => props.tokenNetwork),
);

defineEmits<{
  (e: 'openCallModal'): void;
  (e: 'shareToX'): void;
  (e: 'copyTokenLink'): void;
  (e: 'togglePin', address: string): void;
  (e: 'copyAddress', address: string): void;
}>();

function safeUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
}
</script>
