import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const robots = readFileSync(resolve(__dirname, '../public/robots.txt'), 'utf8');

/**
 * Whether robots.txt lets a crawler fetch `path`, by the standard rule (RFC 9309): the longest
 * matching Allow or Disallow prefix wins, and Allow wins a tie.
 */
function allowed(path: string): boolean {
  let best = { length: -1, allow: true };
  for (const line of robots.split('\n')) {
    const m = /^(Allow|Disallow):\s*(\S*)/i.exec(line.trim());
    if (!m || !m[2] || !path.startsWith(m[2])) continue;
    const allow = m[1].toLowerCase() === 'allow';
    if (m[2].length > best.length || (m[2].length === best.length && allow)) {
      best = { length: m[2].length, allow };
    }
  }
  return best.allow;
}

const WALLET = '0xbc42a5c817516fc2721260b1d07212fac03bf0f4';
const TOKEN = '0xa8b876c36178e98f3142dde60c40c64fb0f8fbc9';

describe('robots.txt', () => {
  it('lets link-preview crawlers (X, Telegram) fetch the invite and PnL card images', () => {
    expect(allowed(`/api/referrals/${WALLET}/card.png`)).toBe(true);
    expect(allowed(`/api/pnl/${WALLET}/${TOKEN}/card.png`)).toBe(true);
  });

  it('keeps the rest of the API, the DEX adapter and the devops page out', () => {
    expect(allowed('/api/tokens')).toBe(false);
    expect(allowed(`/api/users/${WALLET}`)).toBe(false);
    expect(allowed('/dex/robinhood/events')).toBe(false);
    expect(allowed('/devops')).toBe(false);
  });

  it('allows the app pages', () => {
    expect(allowed('/')).toBe(true);
    expect(allowed(`/token/${TOKEN}`)).toBe(true);
    expect(allowed('/gotonfun')).toBe(true);
  });
});
