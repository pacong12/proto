import { isAddress } from '@goton/shared-types';
import { apiFetch } from './api-client';
import { hasStoredSession } from './session-store';
import { userIdentity } from '@/composables/useProfiles';

const KEY = 'proto:referrer';

// A ref is either a 0x address or an identity string (username slug / handle / name), matching the
// characters the username router accepts. Bounded so a junk query string can never be stored.
const REF_PATTERN = /^[a-z0-9_.#@-]{1,64}$/;

/**
 * Records the `?ref=<wallet-or-username>` of the landing URL (first-touch: an existing referrer is
 * kept), so the wallet that connects next can be attributed to it. The ref may be an address or a
 * username/slug (e.g. `aerobrassgriffin-79c8`), resolved to an address at attribution time. A
 * no-op for anything that is neither.
 */
export function captureReferral(search: string = window.location.search): void {
  try {
    const raw = new URLSearchParams(search).get('ref');
    if (!raw) return;
    const ref = raw.trim().toLowerCase();
    if ((isAddress(ref) || REF_PATTERN.test(ref)) && !localStorage.getItem(KEY)) {
      localStorage.setItem(KEY, ref);
    }
  } catch {
    // Storage or URL unavailable: no attribution, no crash.
  }
}

/**
 * The URL-safe referral code for a wallet: its custom username when it has one, else its generated
 * slug (e.g. `aerobrassgriffin-79c8`). Both map back to the address through `/api/users/resolve`;
 * a released custom username keeps pointing at this wallet while it is held (90 days), and the
 * generated slug always does. Null for a missing/invalid wallet.
 */
export function referralCode(wallet?: string | null): string | null {
  if (!wallet || !isAddress(wallet)) return null;
  return userIdentity(wallet).path.slice(1);
}

/**
 * Appends `?ref=<referralCode>` for a wallet to a share URL (first-touch referral), so links a user
 * shares credit them. Returns the URL unchanged when there is no connected wallet.
 */
export function withReferral(url: string, wallet?: string | null): string {
  const code = referralCode(wallet);
  if (!code) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}ref=${encodeURIComponent(code)}`;
}

/** Resolves a stored ref (address or username/slug/handle) to a wallet address, or null. */
async function resolveReferrerAddress(ref: string): Promise<string | null> {
  if (isAddress(ref)) return ref.toLowerCase();
  try {
    const res = await apiFetch<{ success: boolean; data?: { address?: string } }>(
      `/api/users/resolve?query=${encodeURIComponent(ref)}`,
    );
    const addr = res?.success ? res.data?.address : undefined;
    return addr && isAddress(addr) ? addr.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function storedReferrer(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function clearStoredReferrer(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

/**
 * Attributes the wallet to the stored referrer, once. The API only takes an attribution from the
 * referee's own session (GT-09), so without one the referrer stays stored and this runs again when
 * the wallet signs in (onSessionOpened); it never prompts for a signature itself. Clears the
 * stored referrer after posting. A no-op when there is no referrer, or it is the wallet itself.
 */
export async function attributeReferral(referee: string): Promise<void> {
  const rawReferrer = storedReferrer();
  if (!rawReferrer || !isAddress(referee) || !hasStoredSession(referee)) return;
  try {
    const referrer = await resolveReferrerAddress(rawReferrer);
    if (referrer && referrer !== referee.toLowerCase()) {
      await apiFetch('/api/referrals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(await (await import('./session')).getSessionHeaders(referee)),
        },
        body: JSON.stringify({ referee, referrer }),
      });
    }
  } catch {
    // Non-blocking: the referral simply is not recorded.
  } finally {
    clearStoredReferrer();
  }
}

export interface ReferralStats {
  count: number;
  referees: Array<{ referee: string; createdAt: number }>;
}

export async function fetchReferralStats(referrer: string): Promise<ReferralStats> {
  try {
    const res = await apiFetch<{ success: boolean; data: ReferralStats }>(
      `/api/referrals?referrer=${referrer}`,
    );
    return res.success ? res.data : { count: 0, referees: [] };
  } catch {
    return { count: 0, referees: [] };
  }
}

/** A referrer's accrued rewards on one chain, in that chain's quote asset (ADR 004). */
export interface ReferralChainReward {
  chainId: number;
  quoteSymbol: string;
  reward: number;
  rewardUsd: number;
  trades: number;
}

export interface ReferralRewards {
  rateBps: number;
  partner: boolean;
  windowDays: number;
  activeReferees: number;
  chains: ReferralChainReward[];
  totalRewardUsd: number;
}

export async function fetchReferralRewards(referrer: string): Promise<ReferralRewards | null> {
  try {
    const res = await apiFetch<{ success: boolean; data: ReferralRewards }>(
      `/api/referrals/rewards?referrer=${referrer}`,
    );
    return res.success ? res.data : null;
  } catch {
    return null;
  }
}

/** One referrer on the Referral Race board. */
export interface RaceStanding {
  rank: number;
  referrer: string;
  valid: number;
  total: number;
  prize: number;
}

/** The Referral Race: rules, status, the top standings and the caller's own entry. */
export interface ReferralRace {
  status: 'upcoming' | 'live' | 'ended';
  startsAt: number;
  endsAt: number;
  minUsd: number;
  prizes: number[];
  prizeSymbol: string;
  totalPrize: number;
  referrers: number;
  standings: RaceStanding[];
  you: RaceStanding | null;
  updatedAt: number;
}

export async function fetchReferralRace(referrer?: string | null): Promise<ReferralRace | null> {
  try {
    const query = referrer ? `?referrer=${referrer}` : '';
    const res = await apiFetch<{ success: boolean; data: ReferralRace }>(
      `/api/referrals/race${query}`,
    );
    return res.success ? res.data : null;
  } catch {
    return null;
  }
}

/** One chain's claim proof for an account (ADR 004 phase 2), as the API serves it. */
export interface ReferralClaimProof {
  chainId: number;
  contract: `0x${string}`;
  epoch: number;
  root: `0x${string}`;
  /** Cumulative amount in wei. */
  amount: string;
  proof: `0x${string}`[];
}

export async function fetchReferralClaimProofs(account: string): Promise<ReferralClaimProof[]> {
  try {
    const res = await apiFetch<{ success: boolean; data: { claims: ReferralClaimProof[] } }>(
      `/api/referrals/claims?account=${account}`,
    );
    return res.success ? res.data.claims : [];
  } catch {
    return [];
  }
}
