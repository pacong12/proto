import { jazziconSvg } from '@goton/shared-types';
import { CARD_HEIGHT, CARD_WIDTH, clip, escapeXml, gotonCoin, liquid, qr, seedOf } from '../../pnl';

import type { InviteCard } from '../application/invite-card.service';

/** The same palette as the PnL card, so the two read as one family. */
const C = {
  background: '#07060a',
  border: '#2a2730',
  text: '#ffffff',
  muted: '#a1a1aa',
  brand: '#E7239F',
  violet: '#8B5CF6',
};

/** The inviter's photo, or the jazzicon the app shows for them, in a brand ring. */
function avatar(card: InviteCard): string {
  const cx = 104;
  const cy = 196;
  const r = 44;
  const photo = card.avatar
    ? `<clipPath id="avatar"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
      <image href="${card.avatar}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#avatar)" preserveAspectRatio="xMidYMid slice"/>`
    : jazziconSvg(card.wallet, cx, cy, r, 'avatar');
  return `<circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="url(#edge)"/>
    ${photo}`;
}

/** A feature line with a brand tick, at row `i` of the left column. */
function perk(text: string, i: number): string {
  const y = 430 + i * 44;
  return `<circle cx="76" cy="${y - 7}" r="12" fill="${C.brand}" fill-opacity="0.16"/>
    <path d="M70 ${y - 7} l4 4 l8 -8" fill="none" stroke="${C.brand}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="100" y="${y}" font-size="22" font-weight="600" fill="${C.text}">${text}</text>`;
}

/**
 * The invite card (1200×630, the Open Graph size); `brandLogo` is the white Goton mark and
 * `coinLogo` the pink one on the coin, both as hrefs.
 */
export function inviteCardSvg(
  card: InviteCard,
  brandLogo: string,
  siteHost: string,
  coinLogo = brandLogo,
): string {
  const shortLink = card.inviteUrl.replace(/^https?:\/\//, '');
  const joined =
    card.referred > 0
      ? `<rect x="808" y="64" width="276" height="40" rx="20" fill="#ffffff" fill-opacity="0.06" stroke="${C.border}"/>
    <circle cx="832" cy="84" r="5" fill="#22c55e"/>
    <text x="846" y="91" font-size="18" fill="${C.muted}"><tspan font-weight="700" fill="${C.text}">${card.referred.toLocaleString('en-US')}</tspan> ${
      card.referred === 1 ? 'friend has' : 'friends have'
    } joined</text>`
      : `<text x="808" y="84" font-size="18" font-weight="600" fill="${C.muted}">${escapeXml(siteHost)}</text>`;
  const dots = Array.from({ length: 12 }, (_, r) =>
    Array.from(
      { length: 20 },
      (_, c) =>
        `<circle cx="${24 + c * 60}" cy="${24 + r * 54}" r="1.4" fill="#ffffff" fill-opacity="0.05"/>`,
    ).join(''),
  ).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" font-family="Inter">
  <defs>
    <linearGradient id="edge" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="${C.brand}"/>
      <stop offset="1" stop-color="${C.violet}"/>
    </linearGradient>
    <linearGradient id="headline" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="${C.brand}"/>
      <stop offset="1" stop-color="#c084fc"/>
    </linearGradient>
  </defs>
  <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${C.background}"/>
  ${liquid(CARD_WIDTH, CARD_HEIGHT, seedOf(card.wallet))}
  <g opacity="0.7">${gotonCoin(690, 450, 140, coinLogo)}</g>
  ${dots}
  <rect x="10" y="10" width="${CARD_WIDTH - 20}" height="${CARD_HEIGHT - 20}" rx="28" fill="none" stroke="url(#edge)" stroke-opacity="0.55" stroke-width="2"/>
  <image href="${brandLogo}" x="56" y="58" width="32" height="36"/>
  <text x="98" y="84" font-size="26" font-weight="700" fill="${C.text}">Goton</text>
  ${joined}
  ${avatar(card)}
  <text x="168" y="186" font-size="34" font-weight="700" fill="${C.text}">${escapeXml(clip(card.name, 24))}</text>
  <text x="168" y="220" font-size="22" fill="${C.muted}">${card.handle && card.handle !== card.name ? `@${escapeXml(clip(card.handle, 20))} · ` : ''}invites you to Goton</text>
  <text x="56" y="312" font-size="58" font-weight="700" fill="${C.text}">Launch and trade</text>
  <text x="56" y="378" font-size="58" font-weight="700" fill="url(#headline)">memecoins on-chain.</text>
  ${perk('Liquidity locked forever', 0)}
  ${perk('Fees shared with creators and holders', 1)}
  ${perk('Launch on every supported network', 2)}
  <rect x="808" y="150" width="336" height="420" rx="28" fill="${C.background}" fill-opacity="0.72" stroke="url(#edge)" stroke-opacity="0.6" stroke-width="2"/>
  ${qr(card.inviteUrl, 846, 188, 260)}
  <text x="976" y="500" text-anchor="middle" font-size="24" font-weight="700" fill="${C.text}">Scan to join</text>
  <rect x="${976 - 140}" y="518" width="280" height="34" rx="17" fill="#ffffff" fill-opacity="0.06"/>
  <text x="976" y="541" text-anchor="middle" font-size="15" font-weight="600" fill="${C.muted}">${escapeXml(clip(shortLink, 32))}</text>
</svg>`;
}
