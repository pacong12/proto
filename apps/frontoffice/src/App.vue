<template>
  <div
    class="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-foreground selection:text-background"
  >
    <MaintenanceBanner />
    <AppNavbar v-if="!isLandingRoute" @open-search="searchOpen = true" />

    <main
      :class="
        isTradeRoute || isLandingRoute
          ? 'flex-1 w-full min-h-[100dvh]'
          : 'flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:py-8 min-h-[100dvh]'
      "
    >
      <RouterView />
    </main>

    <!-- Footer with real router navigation -->
    <footer
      v-if="!isMiniApp"
      class="border-t border-border bg-card text-muted-foreground py-10 sm:py-12 px-4 mt-12 transition-colors"
    >
      <div class="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8 mb-8 text-sm">
        <!-- Brand: the logo assembles from particles in its own pink and scatters from the pointer. -->
        <RouterLink to="/launchpad" class="inline-flex self-start" aria-label="goton">
          <ParticleShape src="/logo-pink.svg" label="goton" :width="132" :height="144" :gap="3" />
        </RouterLink>

        <!-- Product Links -->
        <div class="space-y-2">
          <h2 class="text-sm font-semibold uppercase tracking-wider text-foreground">
            {{ t('product') }}
          </h2>
          <ul class="space-y-2 text-sm text-muted-foreground">
            <li>
              <RouterLink to="/launchpad" class="hover:text-primary transition">
                {{ t('explore') }}
              </RouterLink>
            </li>
            <li>
              <RouterLink to="/launchpad/create" class="hover:text-primary transition">
                {{ t('create') }}
              </RouterLink>
            </li>
            <li>
              <RouterLink to="/memestock" class="hover:text-primary transition">
                {{ t('memestock') }}
              </RouterLink>
            </li>
            <li>
              <RouterLink to="/analytics" class="hover:text-primary transition">
                {{ t('analytics') }}
              </RouterLink>
            </li>
            <li>
              <RouterLink :to="userProfileUrl" class="hover:text-primary transition">
                {{ t('profile') }}
              </RouterLink>
            </li>
            <li>
              <a
                :href="docsUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="hover:text-primary transition inline-flex items-center gap-1"
              >
                <span>Docs</span>
                <ExternalLink class="w-3 h-3 text-muted-foreground" />
              </a>
            </li>
          </ul>
        </div>

        <!-- Legal & Privacy Policy Modal Trigger -->
        <div class="space-y-2">
          <h2 class="text-sm font-semibold uppercase tracking-wider text-foreground">
            {{ t('legal') }}
          </h2>
          <ul class="space-y-2 text-sm text-muted-foreground">
            <li>
              <a
                :href="legalUrl('terms-of-service', locale)"
                target="_blank"
                rel="noopener"
                class="hover:text-primary transition"
              >
                {{ t('termsOfService') }}
              </a>
            </li>
            <li>
              <a
                :href="legalUrl('privacy-policy', locale)"
                target="_blank"
                rel="noopener"
                class="hover:text-primary transition"
              >
                {{ t('privacyPolicy') }}
              </a>
            </li>
            <li>
              <a
                :href="legalUrl('cookie-policy', locale)"
                target="_blank"
                rel="noopener"
                class="hover:text-primary transition"
              >
                {{ t('cookiePolicy') }}
              </a>
            </li>
            <li>
              <button
                type="button"
                class="hover:text-primary transition cursor-pointer"
                @click="cookieSettingsOpen = true"
              >
                {{ t('cookieSettings') }}
              </button>
            </li>
          </ul>
          <p class="text-xs leading-relaxed text-muted-foreground pt-2">
            {{ t('footerDisclaimer') }}
          </p>
        </div>
      </div>

      <div
        class="max-w-7xl mx-auto pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground"
      >
        <p>{{ t('copyright') }}</p>
        <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
          <a
            href="https://x.com/gotonfun"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-foreground transition flex items-center gap-1 font-medium"
          >
            <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
              />
            </svg>
            <span>@gotonfun</span>
          </a>
          <span>•</span>
          <a
            href="https://t.me/gotonlabscommunity"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-foreground transition flex items-center gap-1 font-medium"
          >
            <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"
              />
            </svg>
            <span>Telegram</span>
          </a>
          <span>•</span>
          <a
            href="https://github.com/Goton-Labs/launchpad"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-foreground transition flex items-center gap-1 font-medium"
          >
            <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M12 .5C5.73.5.75 5.48.75 11.75c0 4.97 3.22 9.18 7.69 10.67.56.1.77-.24.77-.54v-1.9c-3.13.68-3.79-1.51-3.79-1.51-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.28-5.13-1.25-5.13-5.57 0-1.23.44-2.24 1.16-3.03-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.16a10.7 10.7 0 0 1 5.64 0c2.15-1.46 3.1-1.16 3.1-1.16.61 1.55.23 2.7.11 2.98.72.79 1.16 1.8 1.16 3.03 0 4.33-2.64 5.29-5.15 5.56.4.35.76 1.03.76 2.08v3.08c0 .3.2.65.78.54a11.26 11.26 0 0 0 7.68-10.67C23.25 5.48 18.27.5 12 .5Z"
              />
            </svg>
            <span>GitHub</span>
          </a>
          <span>•</span>
          <a
            :href="docsUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-foreground transition flex items-center gap-1"
          >
            <BookOpen class="w-3.5 h-3.5" />
            <span>{{ t('docs') || 'Docs' }}</span>
          </a>
          <span>•</span>
          <a
            :href="activeNetwork.blockExplorer"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-foreground transition"
          >
            {{ t('explorer') }}
          </a>
        </div>
      </div>
      <FooterWordmark class="max-w-7xl mx-auto mt-10 -mb-10 sm:-mb-12" />
    </footer>

    <!-- Global Overlays -->
    <WalletModal v-if="walletModalOpen" />
    <SearchDialog v-if="searchOpen" @close="searchOpen = false" @select-token="handleSelectToken" />
    <PrivacyDialog
      v-model:open="termsPromptOpen"
      @accept="acceptTerms"
      @decline="handleTermsDeclined"
    />
    <CookieConsentBanner />
    <Toaster />
    <ConfettiOverlay />
  </div>
</template>

<script setup lang="ts">
import { userIdentity } from '@/composables/useProfiles';
import { defineAsyncComponent, onMounted, onUnmounted, ref, watch, computed } from 'vue';
import { useRouter, useRoute, RouterLink, RouterView } from 'vue-router';
import { ExternalLink, BookOpen } from 'lucide-vue-next';
import { useI18n } from '@/lib/i18n';
import { legalUrl, resolveDocsUrl } from '@/lib/site';
import AppNavbar from './components/AppNavbar.vue';
import FooterWordmark from './components/fx/FooterWordmark.vue';
import MaintenanceBanner from './components/MaintenanceBanner.vue';
import { Toaster } from '@/components/ui/sonner';
import { ConfettiOverlay, ParticleShape } from '@/components/motion';
import { walletAddress, walletModalOpen } from './lib/wallet-store';
import { useWallet } from './composables/useWallet';
import { useOrderNotifications } from './composables/useOrderNotifications';
import { captureReferral, attributeReferral } from './lib/referral';
import { onSessionOpened } from './lib/session-store';
import { useAlertNotifications } from './composables/useAlertNotifications';
import { acceptTerms, cookieSettingsOpen, termsAccepted, termsPromptOpen } from './lib/consent';
import { isMiniApp } from './lib/telegram-mini-app';

const WalletModal = defineAsyncComponent(() => import('./components/WalletModal.vue'));
const SearchDialog = defineAsyncComponent(() => import('./components/SearchDialog.vue'));
const PrivacyDialog = defineAsyncComponent(() => import('./components/PrivacyDialog.vue'));
const CookieConsentBanner = defineAsyncComponent(
  () => import('./components/CookieConsentBanner.vue'),
);

const { t, locale } = useI18n();
const { activeNetwork, disconnectWallet, account } = useWallet();
const router = useRouter();
// Toast when one of the connected wallet's limit / TP / SL orders fills, on any page.
useOrderNotifications(account, router, t);
useAlertNotifications(account, router, t);
const route = useRoute();
const docsUrl = computed(() => resolveDocsUrl());

const userProfileUrl = computed(() => {
  if (walletAddress.value) {
    return userIdentity(walletAddress.value).path;
  }
  return '/launchpad';
});

// Trade page uses full-width terminal layout — no outer max-width / padding
// The landing page has its own header and full-bleed sections.
const isLandingRoute = computed(() => route.name === 'landing');

const isTradeRoute = computed(
  () => route.name === 'trade' || route.path.startsWith('/launchpad/0x'),
);

const searchOpen = ref(false);

function handleSelectToken(address: string) {
  router.push(`/token/${address}`);
}

// Ask for the terms as soon as a wallet connects; signing and sending also require them.
function promptTermsIfConnected() {
  if (!termsAccepted.value && walletAddress.value) termsPromptOpen.value = true;
}

function handleTermsDeclined() {
  void disconnectWallet();
}

watch(walletAddress, (addr) => {
  if (addr) promptTermsIfConnected();
});

function handleKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchOpen.value = !searchOpen.value;
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  promptTermsIfConnected();
  // Record a ?ref=<wallet> landing so the wallet that connects next is attributed to it.
  captureReferral();
});

// Attribute the connected wallet to its referrer (first-touch): on connect when a session is
// stored, else as soon as the wallet signs in.
onSessionOpened((addr) => void attributeReferral(addr));
watch(
  account,
  (addr) => {
    if (addr) void attributeReferral(addr);
  },
  { immediate: true },
);

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>
