import { apiFetch } from './api-client';
import { getSessionHeaders } from './session';

/** Whether this browser can do Web Push at all (service worker + PushManager + Notification). */
export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/** Current notification permission, or 'unsupported'. */
export function pushPermission(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

/** base64url VAPID key → the Uint8Array the PushManager wants as applicationServerKey. */
function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

let registration: ServiceWorkerRegistration | null = null;

/** Registers the service worker once; a no-op (returns null) where push is unsupported. */
export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  if (registration) return registration;
  try {
    registration = await navigator.serviceWorker.register('/sw.js');
    return registration;
  } catch {
    return null;
  }
}

/** Why enabling push did or did not work. */
export type PushEnableResult =
  | 'ok'
  /** This browser has no service worker, PushManager or Notification API. */
  | 'unsupported'
  /** The user blocked notifications (now or earlier) for this site. */
  | 'denied'
  /** The API has no VAPID keys, so it cannot send pushes. */
  | 'unavailable'
  /** Subscribing or registering the subscription failed. */
  | 'error';

/** Whether the API can send pushes (it has VAPID keys); false when it cannot be reached. */
export async function isPushAvailable(): Promise<boolean> {
  const vapid = await fetchVapidKey();
  return Boolean(vapid);
}

async function fetchVapidKey(): Promise<string | null> {
  const res = await apiFetch<{ success: boolean; data: { publicKey: string; enabled: boolean } }>(
    '/api/push/vapid-public-key',
  ).catch(() => null);
  return res?.success && res.data.enabled && res.data.publicKey ? res.data.publicKey : null;
}

/** Is this browser currently subscribed to push? */
export async function isPushEnabled(): Promise<boolean> {
  const reg = await ensureServiceWorker();
  if (!reg) return false;
  const sub = await reg.pushManager.getSubscription();
  return Boolean(sub);
}

/**
 * Enables push for `wallet`: checks the API can send pushes, requests permission, subscribes, and
 * registers the subscription with the API. Never throws; the result says what stopped it.
 * The API is asked first so the browser's permission prompt is not shown for nothing.
 */
export async function enablePush(wallet: string): Promise<PushEnableResult> {
  const reg = await ensureServiceWorker();
  if (!reg) return 'unsupported';

  const publicKey = await fetchVapidKey();
  if (!publicKey) return 'unavailable';

  if (Notification.permission === 'denied') return 'denied';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';

  try {
    const existing = await reg.pushManager.getSubscription();
    // Cast: the DOM lib types applicationServerKey as BufferSource; the Uint8Array satisfies it.
    const applicationServerKey = urlBase64ToUint8Array(publicKey) as BufferSource;
    const subscription =
      existing ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }));

    const res = await apiFetch<{ success: boolean }>('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await getSessionHeaders(wallet)) },
      body: JSON.stringify({ wallet, subscription: subscription.toJSON() }),
    });
    return res?.success ? 'ok' : 'error';
  } catch {
    // Subscribing (push service unreachable, key rejected) or the session signature failed.
    return 'error';
  }
}

/** Disables push for this browser: unsubscribes locally and tells the API to drop it. */
export async function disablePush(wallet: string): Promise<void> {
  const reg = await ensureServiceWorker();
  if (!reg) return;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => {});
  await apiFetch('/api/push/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await getSessionHeaders(wallet)) },
    body: JSON.stringify({ wallet, endpoint }),
  }).catch(() => {});
}
