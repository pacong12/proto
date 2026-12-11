/** Rows as stored; the service adds the moderator flag to authors. */
export interface StoredAuthor {
  address: string;
  handle: string | null;
}

export interface StoredMessage {
  id: number;
  author: StoredAuthor;
  content: string;
  createdAt: number;
}

export interface StoredTopic {
  id: number;
  author: StoredAuthor;
  title: string;
  body: string;
  replyCount: number;
  createdAt: number;
  lastActivityAt: number;
}

export interface StoredReply {
  id: number;
  topicId: number;
  author: StoredAuthor;
  content: string;
  createdAt: number;
}

export type CommunityReportKind = 'message' | 'topic' | 'reply';

/** Persistence of the community space. Removed rows are never returned. */
export interface CommunityStorePort {
  /** Messages with id > `after`, oldest first, or the newest `limit` when `after` is null. */
  listMessages(after: number | null, limit: number): StoredMessage[];
  /** The `limit` messages before id `before`, oldest first (scrolling back). */
  listMessagesBefore(before: number, limit: number): StoredMessage[];
  addMessage(author: string, content: string, now: number): StoredMessage;
  removeMessage(id: number, now: number): boolean;

  listTopics(offset: number, limit: number): StoredTopic[];
  getTopic(id: number): StoredTopic | null;
  addTopic(author: string, title: string, body: string, now: number): StoredTopic;
  removeTopic(id: number, now: number): boolean;

  listReplies(topicId: number): StoredReply[];
  addReply(topicId: number, author: string, content: string, now: number): StoredReply | null;
  removeReply(id: number, now: number): boolean;

  mutedUntil(address: string, now: number): number | null;
  mute(address: string, until: number, by: string, now: number): void;
  unmute(address: string): void;

  /** Records a report once per reporter and target; returns false if it already existed. */
  report(kind: CommunityReportKind, targetId: number, reporter: string, now: number): boolean;
  exists(kind: CommunityReportKind, targetId: number): boolean;

  /** Deletes everything a wallet wrote (privacy erasure); returns the number of rows. */
  eraseAuthor(address: string): number;
}
