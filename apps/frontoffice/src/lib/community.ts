import type {
  CommunityAuthor,
  CommunityMessage,
  CommunityReply,
  CommunityTopic,
  CommunityTopicDetail,
  CommunityViewer,
} from '@goton/shared-types';
import { apiFetch } from './api-client';
import { getSessionHeaders } from './session';

interface Envelope<T> {
  success: boolean;
  data: T;
}

export type CommunityKind = 'messages' | 'topics' | 'replies';

/** `@handle`, or the shortened wallet address. */
export function authorLabel(author: Pick<CommunityAuthor, 'address' | 'handle'>): string {
  if (author.handle) return `@${author.handle}`;
  return `${author.address.slice(0, 6)}…${author.address.slice(-4)}`;
}

/** Link to the author's goton profile. */
export function authorPath(author: Pick<CommunityAuthor, 'address' | 'handle'>): string {
  return `/u/${author.handle ?? author.address}`;
}

/** Strips the `API 4xx:` prefix api-client adds, leaving the server's message. */
export function communityErrorMessage(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  return text.replace(/^API \d+:\s*/, '');
}

export async function fetchMessages(query: {
  after?: number;
  before?: number;
  limit?: number;
}): Promise<CommunityMessage[]> {
  const params = new URLSearchParams();
  if (query.after !== undefined) params.set('after', String(query.after));
  if (query.before !== undefined) params.set('before', String(query.before));
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  const qs = params.toString();
  const res = await apiFetch<Envelope<CommunityMessage[]>>(
    `/api/community/messages${qs ? `?${qs}` : ''}`,
  );
  return res.data;
}

async function asWallet<T>(wallet: string, path: string, init: RequestInit): Promise<T> {
  const headers = await getSessionHeaders(wallet);
  const res = await apiFetch<Envelope<T>>(path, { ...init, headers });
  return res.data;
}

export function postMessage(wallet: string, content: string): Promise<CommunityMessage> {
  return asWallet(wallet, '/api/community/messages', {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export async function fetchTopics(offset = 0, limit = 30): Promise<CommunityTopic[]> {
  const res = await apiFetch<Envelope<CommunityTopic[]>>(
    `/api/community/topics?offset=${offset}&limit=${limit}`,
  );
  return res.data;
}

export async function fetchTopic(id: number): Promise<CommunityTopicDetail> {
  const res = await apiFetch<Envelope<CommunityTopicDetail>>(`/api/community/topics/${id}`);
  return res.data;
}

export function postTopic(wallet: string, title: string, body: string): Promise<CommunityTopic> {
  return asWallet(wallet, '/api/community/topics', {
    method: 'POST',
    body: JSON.stringify({ title, body }),
  });
}

export function postReply(
  wallet: string,
  topicId: number,
  content: string,
): Promise<CommunityReply> {
  return asWallet(wallet, `/api/community/topics/${topicId}/replies`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export function reportPost(wallet: string, kind: CommunityKind, id: number): Promise<unknown> {
  return asWallet(wallet, `/api/community/${kind}/${id}/report`, { method: 'POST' });
}

export function removePost(wallet: string, kind: CommunityKind, id: number): Promise<unknown> {
  return asWallet(wallet, `/api/community/${kind}/${id}`, { method: 'DELETE' });
}

export function muteWallet(
  wallet: string,
  target: string,
  minutes: number,
): Promise<{ mutedUntil: number | null }> {
  return asWallet(wallet, '/api/community/mutes', {
    method: 'POST',
    body: JSON.stringify({ address: target, minutes }),
  });
}

export function fetchViewer(wallet: string): Promise<CommunityViewer> {
  return asWallet(wallet, '/api/community/me', { method: 'GET' });
}
