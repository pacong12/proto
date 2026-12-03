/**
 * A small sessionStorage cache for stale-while-revalidate lists: a page shows the last copy at
 * once and refreshes it in the background, instead of a skeleton on every visit. Entries older
 * than `maxAgeMs` are ignored; storage errors (quota, private mode) only mean no cache.
 */
interface Entry<T> {
  at: number;
  value: T;
}

export function readSessionCache<T>(key: string, maxAgeMs: number): T | null {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
    if (!raw) return null;
    const entry = JSON.parse(raw) as Entry<T>;
    return Date.now() - entry.at <= maxAgeMs ? entry.value : null;
  } catch {
    return null;
  }
}

export function writeSessionCache<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value } satisfies Entry<T>));
  } catch {
    // No cache this time.
  }
}
