import { reactive } from 'vue';
import { getUserIdentity } from '@goton/shared-types';
import { apiFetch } from '@/lib/api-client';
import type { ProfileStorageData } from '@/components/profile/types';

// One copy of each wallet's saved profile for the whole app, so the navbar shows the same name
// and photo as /profile and picks up an edit the moment it is saved.
const profiles = reactive(new Map<string, ProfileStorageData | null>());
const inflight = new Map<string, Promise<ProfileStorageData | null>>();
// Custom usernames (handles) of the wallets whose profile has loaded; null when they have none.
const handles = reactive(new Map<string, string | null>());

function key(address: string): string {
  return address.toLowerCase();
}

/** The cached profile; null when the wallet has none (or it has not loaded yet). */
export function getProfile(address?: string | null): ProfileStorageData | null {
  return address ? (profiles.get(key(address)) ?? null) : null;
}

/** Records a profile just loaded, saved or erased, so every view showing it updates. */
export function setProfile(address: string, profile: ProfileStorageData | null): void {
  profiles.set(key(address), profile);
}

/** The wallet's custom username, once its profile has loaded; null when it has none. */
export function getHandle(address?: string | null): string | null {
  return address ? (handles.get(key(address)) ?? null) : null;
}

/** Records a custom username just loaded or changed. */
export function setHandle(address: string, handle: string | null): void {
  handles.set(key(address), handle);
}

// Wallets whose custom username is being fetched, in batches of up to 100 (GET /api/handles).
const pendingHandles = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | undefined;
const HANDLE_BATCH = 100;

function queueHandle(k: string): void {
  if (handles.has(k) || pendingHandles.has(k) || !/^0x[a-f0-9]{40}$/.test(k)) return;
  pendingHandles.add(k);
  flushTimer ??= setTimeout(flushHandles, 0);
}

async function flushHandles(): Promise<void> {
  flushTimer = undefined;
  const batch = [...pendingHandles].slice(0, HANDLE_BATCH);
  batch.forEach((a) => pendingHandles.delete(a));
  if (pendingHandles.size > 0) flushTimer = setTimeout(flushHandles, 0);
  try {
    const res = await apiFetch<{ success: boolean; data: Record<string, string | null> }>(
      `/api/handles?addresses=${batch.join(',')}`,
    );
    for (const a of batch) handles.set(a, res.data?.[a] ?? null);
  } catch {
    // Unknown stays unknown: generated names show meanwhile, and a later render retries.
  }
}

export interface DisplayIdentity {
  /** Name to show: the custom username, else the generated name with its tag. */
  label: string;
  /** Name after an "@": the custom username, else the generated name without its tag. */
  at: string;
  /** Profile URL path: /<custom username>, else /<generated slug> (always resolves). */
  path: string;
}

/**
 * How the app names and links a wallet. Prefers its custom username, which is fetched in the
 * background the first time a wallet is shown; the generated name stands in until then.
 */
export function userIdentity(address?: string | null): DisplayIdentity {
  const id = getUserIdentity(address);
  if (!address) return { label: id.displayName, at: id.name, path: `/${id.slug}` };
  const k = key(address);
  queueHandle(k);
  const handle = handles.get(k) ?? null;
  return {
    label: handle ?? id.displayName,
    at: handle ?? id.name,
    path: `/${handle ?? id.slug}`,
  };
}

/** The wallet's profile URL path (see userIdentity). */
export function profilePath(address: string): string {
  return userIdentity(address).path;
}

/** Loads a wallet's profile from the API once; later calls reuse it unless forced. */
export function loadProfile(address: string, force = false): Promise<ProfileStorageData | null> {
  const k = key(address);
  if (!force && profiles.has(k)) return Promise.resolve(profiles.get(k) ?? null);
  const pending = inflight.get(k);
  if (pending) return pending;
  const request = apiFetch<{
    success: boolean;
    data: { profile: ProfileStorageData | null; handle?: string | null };
  }>(`/api/profiles/${k}`)
    .then((res) => {
      const profile = res.data?.profile ?? null;
      profiles.set(k, profile);
      handles.set(k, res.data?.handle ?? null);
      return profile;
    })
    .finally(() => inflight.delete(k));
  inflight.set(k, request);
  return request;
}
