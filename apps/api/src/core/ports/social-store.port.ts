import { TokenCommentEntity, type CreatorProfile } from '@goton/shared-types';

/** Comments, callouts, follows and creator profiles. */
export interface SocialStorePort {
  findAddressByIdentity?(nameOrSlug: string): Promise<string | null>;
  // Discussion comments & sentiment voting
  saveComment?(comment: TokenCommentEntity): Promise<void>;
  getComments?(tokenAddress: string, viewerAddress?: string): Promise<TokenCommentEntity[]>;
  getFeedCallouts?(
    limit?: number,
    offset?: number,
    viewerAddress?: string,
    authorAddress?: string,
  ): Promise<import('@goton/shared-types').FeedCalloutItem[]>;
  getCalloutThread?(
    calloutId: string,
    viewerAddress?: string,
  ): Promise<import('@goton/shared-types').FeedCalloutItem | null>;
  /**
   * Follows (addresses are compared lowercase). Sets the follow to `want` when given (idempotent),
   * else toggles it, and returns the new state.
   */
  toggleFollow?(
    follower: string,
    followee: string,
    want?: boolean,
  ): Promise<{ following: boolean; followers: number }>;
  getFollowStats?(
    address: string,
    viewer?: string,
  ): Promise<{ followers: number; following: number; isFollowing: boolean }>;
  /** Newest first. */
  listFollows?(
    address: string,
    direction: 'followers' | 'following',
    limit?: number,
  ): Promise<Array<{ address: string; since: number }>>;
  toggleCommentLike?(
    commentId: string,
    userAddress: string,
  ): Promise<{ liked: boolean; likesCount: number }>;
  toggleCommentRepost?(
    commentId: string,
    userAddress: string,
  ): Promise<{ reposted: boolean; repostsCount: number }>;
  /** Adds a view when `count` (default true); the view total, or null if there is no comment. */
  incrementCommentViews?(commentId: string, count?: boolean): Promise<number | null>;
  // Sentiment voting
  getProfile?(address: string): Promise<CreatorProfile | null>;
  saveProfile?(address: string, profile: CreatorProfile): Promise<void>;
  /** The wallet's custom username, or null when it has none. */
  getHandle?(address: string): Promise<string | null>;
  /** The wallet holding a custom username (case-insensitive), or null. */
  findAddressByHandle?(handle: string): Promise<string | null>;
  /**
   * Sets (or, with null, removes) a wallet's custom username. Setting the handle it already has is
   * a no-op. Any other change waits `cooldownMs` after the wallet's previous change.
   */
  setHandle?(
    address: string,
    handle: string | null,
    cooldownMs: number,
    holdMs?: number,
  ): Promise<SetHandleResult>;
  /** Custom usernames of many wallets at once (lowercase address to handle; null for none). */
  getHandles?(addresses: string[]): Promise<Record<string, string | null>>;
  /** The previous owner of a handle released less than `holdMs` ago, or null. */
  findHandleHolder?(handle: string, holdMs: number): Promise<string | null>;
  /** GRC-04: erase off-chain social data tied to a wallet. */
  deleteUserData?(address: string): Promise<{
    comments: number;
    likes: number;
    reposts: number;
    sentiment: number;
    profile: number;
    follows: number;
    handle: number;
  }>;
}

export type SetHandleResult =
  | { status: 'ok'; handle: string | null }
  | { status: 'taken' }
  | { status: 'held' }
  | { status: 'cooldown'; retryAt: number };
