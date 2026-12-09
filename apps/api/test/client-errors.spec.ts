import { describe, expect, it } from 'vitest';
import { redactClientText, sanitizeClientError } from '../src/modules/observability';
import { resolveRateLimitTier } from '../src/core';
import { server } from '../src/server';

const ADDRESS = '0xBc42A5c817516FC2721260b1D07212FAc03bf0F4';
const HASH = `0x${'ab'.repeat(32)}`;

describe('client error reports', () => {
  it('redacts addresses, hashes and query strings', () => {
    expect(redactClientText(`swap ${HASH} from ${ADDRESS}`)).toBe('swap 0x[hash] from 0x[address]');
    expect(redactClientText('at https://goton.fun/assets/app.js?ref=gotonfun#x:1:2')).toBe(
      'at https://goton.fun/assets/app.js',
    );
  });

  it('keeps only a redacted pathname and trims long fields', () => {
    const report = sanitizeClientError({
      source: 'vue',
      message: 'x'.repeat(900),
      stack: 'y'.repeat(9000),
      path: `/pnl/${ADDRESS}/${ADDRESS}?ref=someone`,
      wallet: ADDRESS,
    });
    expect(report).toEqual({
      source: 'vue',
      message: 'x'.repeat(500),
      stack: 'y'.repeat(4000),
      path: '/pnl/0x[address]/0x[address]',
    });
  });

  it('rejects reports without a known source or a message', () => {
    expect(sanitizeClientError(null)).toBeNull();
    expect(sanitizeClientError({ source: 'other', message: 'boom' })).toBeNull();
    expect(sanitizeClientError({ source: 'window', message: '  ' })).toBeNull();
    expect(sanitizeClientError({ source: 'window', message: 'boom', path: 'http://x' })?.path).toBe(
      '/',
    );
  });

  it('has its own rate-limit tier', () => {
    expect(resolveRateLimitTier('/api/client-errors', 'POST')).toEqual({
      tier: 'client-errors',
      maxRequests: 20,
    });
  });

  it('accepts a report with 204 and rejects a malformed one with 400', async () => {
    const post = (body: string) =>
      server.fetch(
        new Request('http://localhost:3001/api/client-errors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        }),
      );
    expect(
      (await post(JSON.stringify({ source: 'promise', message: 'boom', path: '/' }))).status,
    ).toBe(204);
    expect((await post(JSON.stringify({ source: 'promise' }))).status).toBe(400);
    expect((await post('not json')).status).toBe(400);
  });
});
