import { onMounted, onUnmounted, ref } from 'vue';
import { API_BASE_URL } from '@/lib/api-client';

export interface LaunchStreamEvent {
  type: 'launch' | 'graduation';
  address: `0x${string}`;
  chainId: number;
}

/**
 * Listens to GET /api/tokens/stream (Server-Sent Events), which the API pushes the moment its
 * indexer records a launch or a graduation, and calls `onEvent` for each one.
 *
 * Reconnects with exponential back-off (2s to 30s). The caller keeps its poll loop as the
 * fallback: while `connected` is false the poll is the only source of new coins.
 */
export function useLaunchStream(onEvent: (event: LaunchStreamEvent) => void) {
  const connected = ref(false);
  let es: EventSource | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let delay = 2_000;
  let stopped = false;

  function connect(): void {
    if (stopped || typeof EventSource === 'undefined') return;
    es?.close();
    es = new EventSource(`${API_BASE_URL}/api/tokens/stream`);
    es.onopen = () => {
      connected.value = true;
      delay = 2_000;
    };
    es.onmessage = (message: MessageEvent) => {
      try {
        const event = JSON.parse(message.data as string) as LaunchStreamEvent;
        if (event && typeof event.address === 'string') onEvent(event);
      } catch {
        // A malformed frame is ignored; the poll still catches the change.
      }
    };
    es.onerror = () => {
      connected.value = false;
      es?.close();
      es = null;
      if (stopped) return;
      reconnectTimer = setTimeout(connect, delay);
      delay = Math.min(delay * 2, 30_000);
    };
  }

  onMounted(connect);
  onUnmounted(() => {
    stopped = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    es?.close();
    es = null;
    connected.value = false;
  });

  return { connected };
}
