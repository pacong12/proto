import { describe, expect, it, vi } from 'vitest';
import { containsForeignLink } from '@goton/shared-types';

const MOD = vi.hoisted(() => {
  const mod = `0x${'d'.repeat(40)}`;
  process.env.COMMUNITY_MODERATORS = `${mod}, not-an-address`;
  return mod;
});

import { SqliteTokenRepository } from '../src/app/storage/sqlite-token.repository';
import { createSessionToken } from '../src/core/auth/session';
import { CommunityService } from '../src/modules/community';
import { InMemoryCacheAdapter } from '../src/modules/observability/infrastructure/in-memory-cache.adapter';
import { server } from '../src/server';

// Distinct wallets per test: the server's database is shared across the file.
const wallet = (n: number) => `0x${n.toString(16).padStart(40, 'c')}`;

function call(method: string, path: string, as?: string, body?: unknown) {
  return server.fetch(
    new Request(`http://localhost:3001${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(as ? { Authorization: `Bearer ${createSessionToken(as).token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

function service(now = () => Date.now()) {
  const repo = new SqliteTokenRepository(':memory:');
  return {
    repo,
    community: new CommunityService(repo.community, new InMemoryCacheAdapter(), [MOD], now),
  };
}

describe('community links', () => {
  it('allows goton links and plain text, blocks other sites', () => {
    expect(containsForeignLink('gm goton, see https://goton.fun/feed')).toBe(false);
    expect(containsForeignLink('docs at docs.goton.fun/protocol/faq')).toBe(false);
    expect(containsForeignLink('price 1.5x today, wen 2.0')).toBe(false);
    expect(containsForeignLink('join t.me/freegoton')).toBe(true);
    expect(containsForeignLink('claim at https://evil.com/goton.fun')).toBe(true);
    expect(containsForeignLink('goton.fun.evil.com')).toBe(true);
    expect(containsForeignLink('airdrop on goton-claim.xyz')).toBe(true);
    expect(containsForeignLink('www.example.org')).toBe(true);
  });
});

describe('community service', () => {
  it('stores chat messages and pages them by id', async () => {
    let now = 1_000_000;
    const { community } = service(() => (now += 10_000));
    // One wallet per message: a wallet may post once every two seconds.
    for (let i = 1; i <= 5; i++) await community.postMessage(wallet(100 + i), `message ${i}`);
    const latest = community.messages({ limit: 3 });
    expect(latest.map((m) => m.content)).toEqual(['message 3', 'message 4', 'message 5']);
    expect(community.messages({ after: latest[0].id }).map((m) => m.content)).toEqual([
      'message 4',
      'message 5',
    ]);
    expect(community.messages({ before: latest[0].id }).map((m) => m.content)).toEqual([
      'message 1',
      'message 2',
    ]);
    expect(latest[0].author).toEqual({ address: wallet(103), handle: null, moderator: false });
  });

  it('rejects empty, too long and link-carrying text', async () => {
    const { community } = service();
    const a = wallet(2);
    await expect(community.postMessage(a, '   ')).rejects.toMatchObject({
      code: 'INVALID_LENGTH',
    });
    await expect(community.postMessage(a, 'x'.repeat(501))).rejects.toMatchObject({
      code: 'INVALID_LENGTH',
    });
    await expect(community.postMessage(a, 'free tokens at t.me/scam')).rejects.toMatchObject({
      code: 'LINKS_NOT_ALLOWED',
    });
    await expect(community.postTopic(a, 'hi', 'body')).rejects.toMatchObject({
      code: 'INVALID_LENGTH',
    });
  });

  it('limits how fast one wallet posts', async () => {
    const { community } = service();
    const a = wallet(3);
    await community.postMessage(a, 'first');
    await expect(community.postMessage(a, 'second')).rejects.toMatchObject({
      code: 'SLOW_DOWN',
      statusCode: 429,
    });
    // Another wallet is not slowed down.
    await community.postMessage(wallet(4), 'other wallet');
  });

  it('keeps topics sorted by latest activity with reply counts', async () => {
    let now = 2_000_000;
    const { community } = service(() => (now += 60_000));
    const a = wallet(5);
    const b = wallet(6);
    const first = await community.postTopic(a, 'First topic', 'Opening post');
    const second = await community.postTopic(b, 'Second topic', 'Another post');
    expect(community.topics({}).map((t) => t.id)).toEqual([second.id, first.id]);
    await community.postReply(b, first.id, 'A reply bumps the topic');
    const listed = community.topics({});
    expect(listed.map((t) => t.id)).toEqual([first.id, second.id]);
    expect(listed[0].replyCount).toBe(1);
    const detail = community.topicDetail(first.id);
    expect(detail.replies.map((r) => r.content)).toEqual(['A reply bumps the topic']);
    await expect(community.postReply(a, 9999, 'nowhere')).rejects.toMatchObject({
      code: 'TOPIC_NOT_FOUND',
    });
  });

  it('lets only moderators remove posts and mute wallets', async () => {
    const { community } = service();
    const a = wallet(7);
    const msg = await community.postMessage(a, 'spam');
    expect(() => community.remove(a, 'message', msg.id)).toThrow(/moderators/);
    community.remove(MOD, 'message', msg.id);
    expect(community.messages({}).find((m) => m.id === msg.id)).toBeUndefined();
    expect(() => community.remove(MOD, 'message', msg.id)).toThrow(/Already removed/);

    expect(() => community.mute(a, wallet(8), 60)).toThrow(/moderators/);
    expect(() => community.mute(MOD, MOD, 60)).toThrow(/cannot be muted/);
    const until = community.mute(MOD, a, 60);
    expect(until).toBeGreaterThan(Date.now());
    await expect(community.postMessage(a, 'back again')).rejects.toMatchObject({
      code: 'MUTED',
    });
    expect(community.viewer(a).mutedUntil).toBe(until);
    expect(community.mute(MOD, a, 0)).toBeNull();
    expect(community.viewer(a).mutedUntil).toBeNull();
    expect(community.viewer(MOD).moderator).toBe(true);
  });

  it('removing a reply lowers the topic count; reports are counted once per wallet', async () => {
    const { community } = service();
    const topic = await community.postTopic(wallet(9), 'Count check', 'Body');
    const reply = await community.postReply(wallet(10), topic.id, 'One reply');
    expect(await community.report(wallet(11), 'reply', reply.id)).toBe(true);
    expect(await community.report(wallet(11), 'reply', reply.id)).toBe(false);
    community.remove(MOD, 'reply', reply.id);
    expect(community.topicDetail(topic.id).topic.replyCount).toBe(0);
    await expect(community.report(wallet(11), 'reply', reply.id)).rejects.toMatchObject({
      code: 'REPORT_TARGET_NOT_FOUND',
    });
  });

  it('erases everything a wallet wrote and fixes reply counts', async () => {
    const { community } = service();
    const a = wallet(12);
    const b = wallet(13);
    await community.postMessage(a, 'mine');
    const own = await community.postTopic(a, 'My topic', 'Body');
    await community.postReply(b, own.id, 'reply under my topic');
    const theirs = await community.postTopic(b, 'Their topic', 'Body');
    await community.postReply(a, theirs.id, 'my reply under theirs');
    expect(community.eraseAuthor(a)).toBe(4);
    expect(community.messages({})).toEqual([]);
    expect(community.topics({}).map((t) => t.id)).toEqual([theirs.id]);
    expect(community.topicDetail(theirs.id).topic.replyCount).toBe(0);
  });
});

describe('community topic listeners', () => {
  it('notifies subscribers of new topics and survives a broken one', async () => {
    const { community } = service();
    const seen: string[] = [];
    community.onTopicCreated(() => {
      throw new Error('broken subscriber');
    });
    const stop = community.onTopicCreated((t) => seen.push(t.title));
    await community.postTopic(wallet(30), 'Listener check', 'Body');
    stop();
    await community.postTopic(wallet(31), 'After unsubscribe', 'Body');
    expect(seen).toEqual(['Listener check']);
  });
});

describe('community routes', () => {
  it('lets anyone read and requires a session to post', async () => {
    const read = await call('GET', '/api/community/messages');
    expect(read.status).toBe(200);
    const anon = await call('POST', '/api/community/messages', undefined, { content: 'gm' });
    expect(anon.status).toBe(401);
    expect((await anon.json()).error.code).toBe('SESSION_REQUIRED');
  });

  it('posts as the session wallet, whatever the body claims', async () => {
    const a = wallet(20);
    const res = await call('POST', '/api/community/messages', a, {
      content: 'gm goton',
      author: wallet(21),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.data.author.address).toBe(a);
    const list = await (await call('GET', '/api/community/messages?limit=100')).json();
    expect(list.data.some((m: { id: number }) => m.id === body.data.id)).toBe(true);
  });

  it('runs a discussion: topic, reply, detail', async () => {
    const a = wallet(22);
    const created = await call('POST', '/api/community/topics', a, {
      title: 'Roadmap questions',
      body: 'What comes after the swap page?',
    });
    expect(created.status).toBe(201);
    const topic = (await created.json()).data;
    const reply = await call('POST', `/api/community/topics/${topic.id}/replies`, wallet(23), {
      content: 'Community chat, apparently.',
    });
    expect(reply.status).toBe(201);
    const detail = await (await call('GET', `/api/community/topics/${topic.id}`)).json();
    expect(detail.data.topic.replyCount).toBe(1);
    expect(detail.data.replies).toHaveLength(1);
    const missing = await call('GET', '/api/community/topics/999999');
    expect(missing.status).toBe(404);
  });

  it('reserves removal and mutes for moderators', async () => {
    const a = wallet(24);
    const msg = (
      await (await call('POST', '/api/community/messages', a, { content: 'oops' })).json()
    ).data;
    const denied = await call('DELETE', `/api/community/messages/${msg.id}`, a);
    expect(denied.status).toBe(403);
    const removed = await call('DELETE', `/api/community/messages/${msg.id}`, MOD);
    expect(removed.status).toBe(200);
    const muted = await call('POST', '/api/community/mutes', MOD, { address: a, minutes: 10 });
    expect(muted.status).toBe(200);
    const me = await (await call('GET', '/api/community/me', a)).json();
    expect(me.data.mutedUntil).toBeGreaterThan(Date.now());
    const blocked = await call('POST', '/api/community/messages', a, { content: 'still here' });
    expect(blocked.status).toBe(403);
  });
});
