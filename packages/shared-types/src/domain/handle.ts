/**
 * Custom usernames ("handles"): a name a wallet picks for its profile URL, goton.fun/<handle>.
 * The generated pseudonym slug (see username.ts) keeps working for every wallet; a handle is an
 * extra, unique name on top of it. The API enforces these rules; the app runs the same check to
 * explain a rejection before sending anything.
 */
import { ARCHETYPES, ELEMENT_MATERIALS, VIBE_ADJECTIVES } from './username';

export const HANDLE_MIN_LENGTH = 3;
export const HANDLE_MAX_LENGTH = 20;

/** How long a wallet waits between handle changes, so names cannot be cycled or squatted. */
export const HANDLE_CHANGE_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * How long a released handle (changed, removed or erased) stays reserved for its previous owner.
 * Meanwhile links that name it, profile URLs and referral codes, keep resolving to that wallet,
 * and no other wallet can take it.
 */
export const HANDLE_RELEASE_HOLD_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * Names no wallet may take: the app's own pages and aliases, the edge worker's paths, and words
 * that would let a handle pass as staff or as the protocol.
 */
export const RESERVED_HANDLES: ReadonlySet<string> = new Set([
  // App routes and aliases
  'launchpad',
  'explore',
  'create',
  'memestock',
  'feed',
  'post',
  'posts',
  'token',
  'tokens',
  'trade',
  'pnl',
  'analytics',
  'referral',
  'referrals',
  'u',
  'user',
  'users',
  'profile',
  'profiles',
  'terms',
  'terms-of-service',
  'privacy',
  'privacy-policy',
  'cookie',
  'cookies',
  'cookie-policy',
  // Edge worker and well-known paths
  'api',
  'assets',
  'dex',
  'health',
  'robots',
  'sitemap',
  'favicon',
  'llms',
  'site-status',
  'static',
  'docs',
  'app',
  'www',
  'mail',
  // Account and staff impersonation
  'admin',
  'administrator',
  'root',
  'system',
  'support',
  'help',
  'helpdesk',
  'security',
  'official',
  'staff',
  'team',
  'mod',
  'moderator',
  'owner',
  'dev',
  'developer',
  'settings',
  'login',
  'logout',
  'signin',
  'signup',
  'register',
  'wallet',
  'null',
  'undefined',
  'anonymous',
]);

/** The protocol's own names: reserved unless the API grants them to the team's wallets. */
export const BRAND_HANDLES: ReadonlySet<string> = new Set([
  'goton',
  'gotonfun',
  'goton-fun',
  'goton_fun',
  'gotonlabs',
  'goton-labs',
  'goton_labs',
  'gotonteam',
  'goton-team',
  'goton_team',
]);

export type HandleRejection =
  'length' | 'charset' | 'edges' | 'address' | 'pseudonym' | 'reserved' | 'brand';

export type HandleCheck =
  { ok: true; handle: string } | { ok: false; reason: HandleRejection; message: string };

/** Lowercases and trims a typed handle, dropping a leading "@". */
export function normalizeHandle(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

/**
 * Whether `raw` is an acceptable handle, and its normalized form. Brand names come back as
 * `brand`: the API may still grant them to the protocol's own wallets.
 */
export function checkHandle(raw: string): HandleCheck {
  const handle = normalizeHandle(raw);
  if (handle.length < HANDLE_MIN_LENGTH || handle.length > HANDLE_MAX_LENGTH) {
    return {
      ok: false,
      reason: 'length',
      message: `Usernames are ${HANDLE_MIN_LENGTH} to ${HANDLE_MAX_LENGTH} characters long.`,
    };
  }
  if (!/^[a-z0-9_-]+$/.test(handle)) {
    return {
      ok: false,
      reason: 'charset',
      message: 'Use only lowercase letters, numbers, "_" and "-".',
    };
  }
  if (!/^[a-z0-9].*[a-z0-9]$/.test(handle) || /[-_]{2}/.test(handle)) {
    return {
      ok: false,
      reason: 'edges',
      message: 'Start and end with a letter or number, and do not repeat "_" or "-".',
    };
  }
  // Anything that reads like a wallet address could be mistaken for one.
  if (/^0x[0-9a-f]*$/.test(handle)) {
    return { ok: false, reason: 'address', message: 'Usernames cannot look like an address.' };
  }
  // Every form a generated name is looked up by (see buildIdentityIndex): "<words>-<4 hex>", the
  // bare words, and the bare 4-hex tag. A handle in any of them could point at another wallet.
  if (/^[0-9a-f]{4}$/.test(handle) || isGeneratedName(handle)) {
    return {
      ok: false,
      reason: 'pseudonym',
      message: 'This shape is used by generated usernames; pick a different one.',
    };
  }
  if (/^[a-z]+-[0-9a-f]{4}$/.test(handle)) {
    return {
      ok: false,
      reason: 'pseudonym',
      message: 'This shape is used by generated usernames; pick a different one.',
    };
  }
  if (RESERVED_HANDLES.has(handle)) {
    return { ok: false, reason: 'reserved', message: 'This username is reserved.' };
  }
  if (BRAND_HANDLES.has(handle)) {
    return { ok: false, reason: 'brand', message: 'This username is reserved for goton.' };
  }
  return { ok: true, handle };
}

const ADJECTIVES = VIBE_ADJECTIVES.map((w) => w.toLowerCase());
const MATERIALS = ELEMENT_MATERIALS.map((w) => w.toLowerCase());
const NOUNS: ReadonlySet<string> = new Set(ARCHETYPES.map((w) => w.toLowerCase()));

/** Whether `name` is adjective + material + archetype, the words of a generated username. */
function isGeneratedName(name: string): boolean {
  for (const adj of ADJECTIVES) {
    if (!name.startsWith(adj)) continue;
    const rest = name.slice(adj.length);
    for (const mat of MATERIALS) {
      if (rest.startsWith(mat) && NOUNS.has(rest.slice(mat.length))) return true;
    }
  }
  return false;
}
