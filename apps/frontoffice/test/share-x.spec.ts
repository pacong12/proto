import { describe, expect, it } from 'vitest';
import { clipWords, xIntentUrl } from '@/lib/share-x';

describe('share-x', () => {
  it('keeps short text as is and collapses whitespace', () => {
    expect(clipWords('  Up  $5  on\n$CAT ', 50)).toBe('Up $5 on $CAT');
  });

  it('cuts long text on a word boundary with an ellipsis', () => {
    const out = clipWords('alpha beta gamma delta epsilon', 18);
    expect(out).toBe('alpha beta gamma…');
    expect(out.length).toBeLessThanOrEqual(18);
  });

  it('puts the link in its own url parameter so X shows the card', () => {
    const href = xIntentUrl('Up +$5 on $CAT', 'https://goton.fun/pnl/a/b');
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe('https://x.com/intent/post');
    expect(url.searchParams.get('text')).toBe('Up +$5 on $CAT');
    expect(url.searchParams.get('url')).toBe('https://goton.fun/pnl/a/b');
  });

  it('leaves the url parameter out when there is no link', () => {
    expect(new URL(xIntentUrl('gm')).searchParams.has('url')).toBe(false);
  });
});
