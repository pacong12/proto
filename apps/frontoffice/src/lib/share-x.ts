/**
 * Opening X's compose window. The link goes in its own `url` parameter so X shows its card
 * preview under the text, and the text is cut on a word boundary to stay inside a post.
 */

/** X counts every link as 23 characters; leave room for it and a separator. */
const MAX_TEXT = 280 - 24;

/** `text` cut to `max` characters on a word boundary, with an ellipsis when cut. */
export function clipWords(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** The compose URL for `text` and an optional link. */
export function xIntentUrl(text: string, url?: string): string {
  const params = new URLSearchParams({ text: clipWords(text, MAX_TEXT) });
  if (url) params.set('url', url);
  return `https://x.com/intent/post?${params.toString()}`;
}

/** Opens X's compose window in a new tab. */
export function openXIntent(text: string, url?: string): void {
  if (typeof window === 'undefined') return;
  window.open(xIntentUrl(text, url), '_blank', 'noopener,noreferrer');
}
