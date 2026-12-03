/**
 * In-process feed of token list changes the indexer makes: a new launch, or a curve that
 * graduated. GET /api/tokens/stream relays it to browsers, so the launchpad shows a coin as soon
 * as it is indexed instead of on its next poll.
 *
 * In-process is enough because the indexer and the HTTP server share one process (server.ts
 * starts the background jobs). A listener that throws is dropped from that delivery only and
 * never reaches the indexer.
 */
export interface LaunchEvent {
  type: 'launch' | 'graduation';
  address: `0x${string}`;
  chainId: number;
}

type Listener = (event: LaunchEvent) => void;

const listeners = new Set<Listener>();

export function publishLaunchEvent(event: LaunchEvent): void {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      // One broken subscriber must not stop the others or the indexer.
    }
  }
}

/** Subscribes to the feed; call the returned function to unsubscribe. */
export function subscribeLaunchEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Open subscriptions, for tests and metrics. */
export function launchListenerCount(): number {
  return listeners.size;
}
