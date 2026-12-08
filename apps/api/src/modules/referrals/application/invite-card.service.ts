import { getUserIdentity, type SiteUrls } from '@goton/shared-types';
import type { ReferralStorePort } from '../../../core/ports/referral-store.port';
import type { SocialStorePort } from '../../../core/ports/social-store.port';

/** What the invite card shows. */
export interface InviteCard {
  /** The inviter's wallet (lowercase), for their jazzicon when they have no photo. */
  wallet: string;
  /** The inviter's saved display name, else their custom username, else their pseudonym. */
  name: string;
  /** Their custom username, shown under the name; null without one. */
  handle: string | null;
  /** Their profile photo as a PNG data URL, or null to draw their jazzicon. */
  avatar: string | null;
  /** How many wallets their link has brought in. */
  referred: number;
  /** Their invite link (the app with ?ref=<their username>), for the QR code. */
  inviteUrl: string;
}

export interface InviteCardDeps {
  profiles: Pick<SocialStorePort, 'getProfile' | 'getHandle'>;
  referrals: Pick<ReferralStorePort, 'getReferralStats'>;
  images: { pngDataUrl(uri: string): Promise<string | null> };
  render(card: InviteCard): Uint8Array | Promise<Uint8Array>;
  site: Pick<SiteUrls, 'appUrl'>;
}

/** A wallet's shareable invite card: who invites, and the link to join through. */
export class InviteCardService {
  constructor(private readonly deps: InviteCardDeps) {}

  async card(wallet: string): Promise<InviteCard> {
    const address = wallet.toLowerCase();
    const [profile, stats, handle] = await Promise.all([
      this.deps.profiles.getProfile?.(address).catch(() => null) ?? null,
      this.deps.referrals.getReferralStats?.(address, 1).catch(() => null) ?? null,
      this.deps.profiles.getHandle?.(address).catch(() => null) ?? null,
    ]);
    const identity = getUserIdentity(address);
    const avatar = profile?.avatarUrl ? await this.deps.images.pngDataUrl(profile.avatarUrl) : null;
    return {
      wallet: address,
      name: profile?.displayName?.trim() || handle || identity.name,
      handle: handle ?? null,
      avatar,
      referred: stats?.count ?? 0,
      // The custom username when set: a released one stays with this wallet while it is held.
      inviteUrl: `${this.deps.site.appUrl}/?ref=${encodeURIComponent(handle || identity.slug)}`,
    };
  }

  async png(wallet: string): Promise<Uint8Array> {
    return this.deps.render(await this.card(wallet));
  }
}
