import { describe, expect, it } from 'vitest';
import { server } from '../src/server';
import {
  launchListenerCount,
  publishLaunchEvent,
  subscribeLaunchEvents,
} from '../src/core/launch-events';

const TOKEN = '0x00000000000000000000000000000000000000bb' as const;
const OTHER = '0x00000000000000000000000000000000000000cc' as const;

/** Reads the stream until a `data:` frame arrives (or gives up after a few chunks). */
async function nextData(reader: ReadableStreamDefaultReader<Uint8Array>): Promise<unknown> {
  const decoder = new TextDecoder();
  let buffer = '';
  for (let i = 0; i < 10; i++) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value);
    const line = buffer.split('\n').find((l) => l.startsWith('data: '));
    if (line) return JSON.parse(line.slice('data: '.length));
  }
  throw new Error(`no data frame in: ${buffer}`);
}

describe('launch events', () => {
  it('delivers to subscribers, survives a throwing one, and unsubscribes', () => {
    const seen: string[] = [];
    const offBroken = subscribeLaunchEvents(() => {
      throw new Error('broken subscriber');
    });
    const off = subscribeLaunchEvents((e) => seen.push(e.address));
    publishLaunchEvent({ type: 'launch', address: TOKEN, chainId: 4663 });
    expect(seen).toEqual([TOKEN]);
    off();
    offBroken();
    publishLaunchEvent({ type: 'launch', address: OTHER, chainId: 4663 });
    expect(seen).toEqual([TOKEN]);
  });
});

describe('GET /api/tokens/stream', () => {
  it('relays launches for the requested chain only, and releases on close', async () => {
    const before = launchListenerCount();
    const ctrl = new AbortController();
    const res = await server.fetch(
      new Request('http://localhost:3001/api/tokens/stream?chainId=4663', {
        signal: ctrl.signal,
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    expect(launchListenerCount()).toBe(before + 1);

    const reader = res.body!.getReader();
    // Another chain's launch is filtered out; the matching one comes through.
    publishLaunchEvent({ type: 'launch', address: OTHER, chainId: 5042 });
    publishLaunchEvent({ type: 'launch', address: TOKEN, chainId: 4663 });
    expect(await nextData(reader)).toEqual({ type: 'launch', address: TOKEN, chainId: 4663 });

    ctrl.abort();
    await reader.cancel().catch(() => undefined);
    expect(launchListenerCount()).toBe(before);
  });
});
