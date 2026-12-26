/**
 * Tokens the apps do not show (HIDDEN_TOKENS: comma-separated addresses, case ignored). A hidden
 * token is still indexed, so its trades, fees, buybacks and referral rewards keep counting; only
 * listings, search and its detail page leave it out.
 */
export function hiddenTokens(raw = process.env.HIDDEN_TOKENS ?? ''): ReadonlySet<string> {
  return new Set(
    raw
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter((a) => /^0x[0-9a-f]{40}$/.test(a)),
  );
}

export function isHiddenToken(address: string, hidden = hiddenTokens()): boolean {
  return hidden.has(address.toLowerCase());
}
