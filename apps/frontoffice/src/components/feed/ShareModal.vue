<template>
  <AnimatePresence>
    <motion.div
      v-if="isOpen && call"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
      :initial="{ opacity: 0 }"
      :animate="{ opacity: 1 }"
      :exit="{ opacity: 0 }"
      :transition="{ duration: 0.2 }"
      @click.self="emit('close')"
    >
      <motion.div
        class="w-full max-w-md rounded-3xl border border-border bg-card shadow-2xl overflow-hidden text-xs flex flex-col max-h-[90vh]"
        :initial="{ opacity: 0, y: 24, scale: 0.96 }"
        :animate="{ opacity: 1, y: 0, scale: 1 }"
        :exit="{ opacity: 0, y: 16, scale: 0.97 }"
        :transition="{ type: 'spring', stiffness: 320, damping: 28 }"
      >
        <!-- Modal Header -->
        <div class="flex items-center justify-between px-5 py-4 border-b border-border">
          <div class="flex items-center gap-2">
            <Share2 class="w-4 h-4 text-primary" />
            <h2 class="text-sm font-bold text-foreground">{{ t('shareCallout') }}</h2>
          </div>
          <button
            type="button"
            class="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Scrollable Body -->
        <div class="p-5 space-y-4 overflow-y-auto">
          <!-- Call Preview Card -->
          <div class="p-3 rounded-xl border border-border bg-muted/30 space-y-2">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <Jazzicon :address="call.authorAddress" :size="20" />
                <span class="font-bold text-foreground">
                  {{ userIdentity(call.authorAddress).label }}
                </span>
                <Badge
                  variant="secondary"
                  class="text-xs px-1 py-0 h-4 bg-primary/10 text-primary border-primary/20"
                >
                  ${{ call.tokenSymbol || 'TOKEN' }}
                </Badge>
              </div>
              <span class="text-xs text-muted-foreground">
                {{ formatRelativeTime(call.createdAt) }}
              </span>
            </div>
            <p class="text-xs text-foreground font-sans line-clamp-2">
              {{ call.content }}
            </p>
          </div>

          <!-- Share Options Grid / List -->
          <div class="space-y-2">
            <!-- 1. Copy Link -->
            <button
              type="button"
              class="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:bg-muted/50 transition cursor-pointer text-left"
              @click="copyPostLink"
            >
              <div class="flex items-center gap-3">
                <div
                  class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
                >
                  <Check v-if="copiedLink" class="w-4 h-4 text-primary" />
                  <Link2 v-else class="w-4 h-4" />
                </div>
                <div>
                  <span class="font-bold text-foreground block">
                    {{ copiedLink ? 'Link Copied!' : 'Copy Link' }}
                  </span>
                  <span class="text-xs text-muted-foreground">
                    Direct permalink to this callout
                  </span>
                </div>
              </div>
              <ChevronRight class="w-4 h-4 text-muted-foreground" />
            </button>

            <!-- 2. Share on X: the main action, so it carries the brand -->
            <button
              type="button"
              class="x-row w-full flex items-center justify-between p-3 rounded-xl border border-[#e7239f]/40 bg-[#e7239f]/5 hover:bg-[#e7239f]/10 transition cursor-pointer text-left active:scale-[0.99]"
              @click="shareOnX"
            >
              <div class="flex items-center gap-3">
                <div
                  class="w-8 h-8 rounded-lg bg-foreground text-background flex items-center justify-center"
                >
                  <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path
                      d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
                    />
                  </svg>
                </div>
                <div>
                  <span class="font-bold text-foreground block">{{ t('shareOnX') }}</span>
                  <span class="text-xs text-muted-foreground">
                    Post with cashtags, targets, and chart link
                  </span>
                </div>
              </div>
              <ExternalLink class="w-4 h-4 text-muted-foreground" />
            </button>

            <!-- 3. Toggle PnL Alpha Card Preview -->
            <button
              type="button"
              class="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:bg-muted/50 transition cursor-pointer text-left"
              :class="showPnlCard ? 'border-primary/50 bg-primary/5' : ''"
              @click="showPnlCard = !showPnlCard"
            >
              <div class="flex items-center gap-3">
                <div
                  class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
                >
                  <TrendingUp class="w-4 h-4" />
                </div>
                <div>
                  <span class="font-bold text-foreground block">{{ t('pnlAlphaCard') }}</span>
                  <span class="text-xs text-muted-foreground">
                    Visual badge card with caller position & targets
                  </span>
                </div>
              </div>
              <ChevronDown
                class="w-4 h-4 text-muted-foreground transition-transform"
                :class="{ 'rotate-180': showPnlCard }"
              />
            </button>
          </div>

          <!-- Visual PnL Alpha Card Preview Area -->
          <div v-if="showPnlCard" class="space-y-3 pt-2">
            <div
              id="pnl-alpha-card"
              class="p-4 rounded-2xl bg-card border-2 border-primary/40 text-card-foreground shadow-xl space-y-3 relative overflow-hidden"
            >
              <!-- Background Glow Accent (#FC4198) -->
              <div
                class="absolute -top-12 -right-12 w-32 h-32 bg-primary/15 rounded-full blur-2xl pointer-events-none"
              />

              <!-- Brand Header -->
              <div
                class="flex items-center justify-between relative z-10 border-b border-border pb-2"
              >
                <div
                  class="flex items-center gap-1.5 font-bold tracking-wider text-xs text-primary"
                >
                  <span>{{ t('protoAlphaSignal') }}</span>
                </div>
                <Badge
                  v-if="isCall"
                  variant="outline"
                  class="text-xs border-primary/30 text-primary"
                >
                  Verified Position
                </Badge>
              </div>

              <!-- Token Details -->
              <div class="flex items-center justify-between relative z-10">
                <div class="flex items-center gap-2.5">
                  <OptimizedImage
                    :src="call.tokenLogo"
                    :alt="call.tokenName || 'Token'"
                    :fallback-text="call.tokenSymbol || 'TOK'"
                    :width="40"
                    :height="40"
                    class="rounded-lg border border-border shrink-0"
                  />
                  <div>
                    <h3 class="font-black text-sm text-foreground">
                      ${{ call.tokenSymbol || 'TOKEN' }}
                    </h3>
                    <p class="text-xs text-muted-foreground">
                      {{ call.tokenName || 'Goton Token' }}
                    </p>
                  </div>
                </div>

                <div class="text-right">
                  <span class="text-xs text-muted-foreground block uppercase font-bold">MC</span>
                  <span class="text-xs font-black text-primary">
                    {{ formatMarketCap(call.tokenMarketCapUsd) }}
                  </span>
                </div>
              </div>

              <!-- Position & Profit Stats Ribbon -->
              <div
                class="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-muted/50 border border-border relative z-10"
              >
                <div>
                  <span class="text-xs text-muted-foreground block uppercase">{{
                    t('callerPosition')
                  }}</span>
                  <span class="text-xs font-bold text-foreground">
                    {{ positionText }}
                  </span>
                </div>
                <div class="text-right">
                  <span class="text-xs text-muted-foreground block uppercase">{{
                    t('currentProfit')
                  }}</span>
                  <span
                    class="text-xs font-bold"
                    :class="profit && !profit.positive ? 'text-rose-500' : 'text-primary'"
                  >
                    {{ profit?.text ?? '—' }}
                  </span>
                </div>
              </div>

              <!-- Card Footer -->
              <div
                class="flex items-center justify-between text-xs text-muted-foreground relative z-10 pt-1"
              >
                <span>by {{ userIdentity(call.authorAddress).label }}</span>
                <span>{{ currentHostDisplay }}/launchpad</span>
              </div>
            </div>

            <!-- PnL Actions -->
            <div class="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant="outline"
                class="w-full text-xs font-bold gap-1.5 h-8 border-border hover:bg-muted cursor-pointer"
                @click="shareOnX"
              >
                <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path
                    d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
                  />
                </svg>
                <span>{{ t('tweetPnl') }}</span>
              </Button>
              <Button
                size="sm"
                variant="default"
                class="w-full text-xs font-bold gap-1.5 h-8 cursor-pointer"
                @click="downloadPnlCard"
              >
                <Download class="w-3.5 h-3.5" />
                <span>{{ t('saveCard') }}</span>
              </Button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  </AnimatePresence>
</template>

<script setup lang="ts">
import { userIdentity } from '@/composables/useProfiles';
import { clipWords, openXIntent } from '@/lib/share-x';
import { AnimatePresence, motion } from 'motion-v';
import { useEscapeClose } from '@/composables/useEscapeClose';
import { withReferral } from '@/lib/referral';
import { walletAddress } from '@/lib/wallet-store';
import { ref, computed } from 'vue';
import {
  Share2,
  X,
  Link2,
  Check,
  TrendingUp,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Download,
} from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import OptimizedImage from '@/components/ui/OptimizedImage.vue';
import { Jazzicon } from '@/components/ui/avatar';
import { formatRelativeTime, formatMarketCap } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/components/ui/sonner';
import { SITE } from '@/lib/site';
import { callPnl } from '@/lib/call-pnl';
import type { FeedCalloutItem } from '@goton/shared-types';

const { t } = useI18n();

const props = defineProps<{
  isOpen: boolean;
  call: FeedCalloutItem | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();
useEscapeClose(
  () => props.isOpen,
  () => emit('close'),
);

/** The server checks a call's position when it is posted; replies have no check behind them. */
const isCall = computed(
  () => Boolean(props.call) && !props.call?.parentId && props.call?.callType !== 'comment',
);

const positionText = computed(() => {
  if (!isCall.value) return '—';
  const usd = props.call?.positionUsd;
  return usd ? `$${usd.toFixed(1)}` : t('holderAtCall');
});

/** Since the call, from the server's prices: the same figure the feed cards show. */
const profit = computed(() => {
  const pnl = props.call ? callPnl(props.call) : null;
  if (!pnl) return null;
  const positive = pnl.pct >= 0;
  const sign = positive ? '+' : '-';
  return {
    positive,
    text:
      pnl.usd === null
        ? `${sign}${Math.abs(pnl.pct).toFixed(1)}%`
        : `${sign}$${Math.abs(pnl.usd).toFixed(1)}`,
  };
});

const copiedLink = ref(false);
const showPnlCard = ref(false);

function getPostUrl(): string {
  if (typeof window === 'undefined' || !props.call) return '';
  // Carry the sharer's ?ref so a shared call grows their referral network.
  return withReferral(`${window.location.origin}/post/${props.call.id}`, walletAddress.value);
}

const currentHostDisplay = computed(() => {
  if (typeof window !== 'undefined') return window.location.host;
  return SITE.appHost;
});

async function copyPostLink(): Promise<void> {
  const url = getPostUrl();
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    copiedLink.value = true;
    toast.success('Link copied to clipboard!');
    setTimeout(() => {
      copiedLink.value = false;
    }, 2500);
  } catch {
    toast.error('Failed to copy link');
  }
}

function shareOnX(): void {
  if (!props.call) return;
  const call = props.call;
  const symbol = call.tokenSymbol ? ` $${call.tokenSymbol}` : '';
  const head = isCall.value ? `Calling${symbol}` : `Reply on${symbol}`;
  const position =
    isCall.value && call.positionUsd ? ` (holding $${call.positionUsd.toFixed(0)})` : '';
  const quote = clipWords(call.content, 180);
  openXIntent(`${head}${position}\n\n"${quote}"\n\nvia @gotonfun`, getPostUrl() || undefined);
}
async function exportPnlCardCanvas(): Promise<string | null> {
  if (typeof document === 'undefined' || !props.call) return null;
  const call = props.call;

  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background
  ctx.fillStyle = '#0f0f11';
  ctx.fillRect(0, 0, 600, 360);

  // Border & Ambient Stroke
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 580, 340);

  // Top header banner
  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('GOTON ALPHA SIGNAL', 30, 45);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '12px monospace';
  if (isCall.value) ctx.fillText('VERIFIED ON-CHAIN POSITION', 380, 45);

  // Divider
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(30, 60);
  ctx.lineTo(570, 60);
  ctx.stroke();

  // Token Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`$${call.tokenSymbol || 'TOKEN'}`, 30, 105);

  ctx.fillStyle = '#71717a';
  ctx.font = '16px sans-serif';
  ctx.fillText(call.tokenName || 'Goton Token', 30, 130);

  // Caller Position Box
  ctx.fillStyle = '#18181b';
  ctx.fillRect(30, 155, 250, 75);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '11px monospace';
  ctx.fillText('CALLER POSITION', 45, 180);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(positionText.value, 45, 210);

  // Profit Box
  ctx.fillStyle = '#18181b';
  ctx.fillRect(310, 155, 250, 75);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '11px monospace';
  ctx.fillText('UNREALIZED PROFIT', 325, 180);
  ctx.fillStyle = !profit.value || profit.value.positive ? '#10b981' : '#f43f5e';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(profit.value?.text ?? '—', 325, 210);

  // Footer
  ctx.fillStyle = '#52525b';
  ctx.font = '12px monospace';
  ctx.fillText(`Caller: ${userIdentity(call.authorAddress).label}`, 30, 310);
  ctx.fillText(`${currentHostDisplay.value}/launchpad`, 410, 310);

  return canvas.toDataURL('image/png');
}

async function downloadPnlCard(): Promise<void> {
  const dataUrl = await exportPnlCardCanvas();
  if (!dataUrl) return;
  const link = document.createElement('a');
  link.download = `proto-pnl-${props.call?.tokenSymbol || 'card'}.png`;
  link.href = dataUrl;
  link.click();
  toast.success('PnL card image downloaded!');
}
</script>
