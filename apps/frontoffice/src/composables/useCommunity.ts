import { onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue';
import type { CommunityMessage, CommunityViewer } from '@goton/shared-types';
import {
  communityErrorMessage,
  fetchMessages,
  fetchViewer,
  postMessage,
  removePost,
  type CommunityKind,
} from '@/lib/community';
import { hasStoredSession } from '@/lib/session';

/** How often the open chat asks for new messages. */
const POLL_MS = 4_000;
/** Messages kept in memory; older ones load again when scrolling back. */
const MAX_KEPT = 400;

/**
 * The viewer's standing in the community (moderator, muted). Read only once the wallet has a
 * session, so opening the page never asks the wallet to sign.
 */
export function useCommunityViewer(wallet: Ref<string | undefined>) {
  const viewer = shallowRef<CommunityViewer | null>(null);

  async function refresh(force = false): Promise<void> {
    const address = wallet.value;
    if (!address || (!force && !hasStoredSession(address))) {
      viewer.value = null;
      return;
    }
    try {
      viewer.value = await fetchViewer(address);
    } catch {
      viewer.value = null;
    }
  }

  watch(wallet, () => void refresh(), { immediate: true });
  return { viewer, refresh };
}

/** The public chat room: initial load, polling for new messages, sending and loading older ones. */
export function useCommunityChat(wallet: Ref<string | undefined>) {
  const messages = ref<CommunityMessage[]>([]);
  const loading = ref(true);
  const loadingOlder = ref(false);
  const reachedStart = ref(false);
  const sending = ref(false);
  const error = ref<string | null>(null);
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const lastId = () => messages.value.at(-1)?.id;

  function append(fresh: CommunityMessage[]): void {
    if (fresh.length === 0) return;
    const known = new Set(messages.value.map((m) => m.id));
    const next = [...messages.value, ...fresh.filter((m) => !known.has(m.id))];
    messages.value = next.length > MAX_KEPT ? next.slice(-MAX_KEPT) : next;
  }

  async function poll(): Promise<void> {
    if (stopped) return;
    try {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        const after = lastId();
        append(await fetchMessages(after === undefined ? { limit: 50 } : { after, limit: 100 }));
      }
    } catch {
      // Network blips: the next poll retries.
    } finally {
      loading.value = false;
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    }
  }

  async function loadOlder(): Promise<void> {
    const first = messages.value[0]?.id;
    if (first === undefined || loadingOlder.value || reachedStart.value) return;
    loadingOlder.value = true;
    try {
      const older = await fetchMessages({ before: first, limit: 50 });
      if (older.length < 50) reachedStart.value = true;
      messages.value = [...older, ...messages.value];
    } catch {
      // Keep what is shown; the user can try again.
    } finally {
      loadingOlder.value = false;
    }
  }

  async function send(content: string): Promise<boolean> {
    const address = wallet.value;
    if (!address || sending.value) return false;
    sending.value = true;
    error.value = null;
    try {
      append([await postMessage(address, content)]);
      return true;
    } catch (e) {
      error.value = communityErrorMessage(e);
      return false;
    } finally {
      sending.value = false;
    }
  }

  async function remove(kind: CommunityKind, id: number): Promise<void> {
    const address = wallet.value;
    if (!address) return;
    try {
      await removePost(address, kind, id);
      messages.value = messages.value.filter((m) => m.id !== id);
    } catch (e) {
      error.value = communityErrorMessage(e);
    }
  }

  void poll();
  onBeforeUnmount(() => {
    stopped = true;
    if (timer) clearTimeout(timer);
  });

  return { messages, loading, loadingOlder, reachedStart, sending, error, send, loadOlder, remove };
}
