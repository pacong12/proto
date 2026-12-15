import { CARD_HEIGHT, CARD_WIDTH, clip, escapeXml, liquid, qr, seedOf } from '../../pnl';
import type { TokenCard } from '../application/token-card.service';

const C = {
  background: '#07060a',
  border: '#2a2730',
  text: '#ffffff',
  muted: '#a1a1aa',
  brand: '#E7239F',
  violet: '#8B5CF6',
};

function usd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0';
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

/** The token's logo in a brand ring, or its first letter when it has none. */
function logo(card: TokenCard): string {
  const cx = 128;
  const cy = 236;
  const r = 72;
  const inner = card.logo
    ? `<clipPath id="logo"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
      <image href="${card.logo}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#logo)" preserveAspectRatio="xMidYMid slice"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#1c1a22"/>
      <text x="${cx}" y="${cy + 24}" text-anchor="middle" font-size="64" font-weight="700" fill="${C.text}">${escapeXml(card.symbol.slice(0, 1).toUpperCase())}</text>`;
  return `<circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="url(#edge)"/>${inner}`;
}

/** Curve progress bar, or the stage once there is no curve left. */
function stage(card: TokenCard): string {
  if (card.stage === 'curve') {
    const width = 560;
    const fill = Math.max(8, Math.round(width * card.progress));
    const pct = (card.progress * 100).toFixed(card.progress < 0.1 ? 1 : 0);
    return `<text x="56" y="420" font-size="22" font-weight="600" fill="${C.muted}">Bonding curve: <tspan fill="${C.text}" font-weight="700">${pct}%</tspan> to graduation</text>
    <rect x="56" y="440" width="${width}" height="18" rx="9" fill="#ffffff" fill-opacity="0.08"/>
    <rect x="56" y="440" width="${fill}" height="18" rx="9" fill="url(#edge)"/>`;
  }
  const label =
    card.stage === 'graduated' ? 'Graduated to Uniswap v4' : 'Trading in a Uniswap v4 pool';
  return `<text x="56" y="440" font-size="26" font-weight="700" fill="${C.text}">${label}</text>`;
}

/** A token's share card (1200x630, the Open Graph size). `brandLogo` is the white goton mark. */
export function tokenCardSvg(card: TokenCard, brandLogo: string): string {
  const badge =
    card.official === 'main'
      ? `<rect x="232" y="276" width="112" height="34" rx="10" fill="${C.brand}"/>
    <text x="288" y="299" text-anchor="middle" font-size="18" font-weight="700" fill="#ffffff">Official</text>`
      : card.official === 'community'
        ? `<rect x="232" y="276" width="140" height="34" rx="10" fill="none" stroke="${C.border}" stroke-width="2"/>
    <text x="302" y="299" text-anchor="middle" font-size="18" font-weight="700" fill="${C.muted}">Community</text>`
        : '';
  const shortLink = card.url.replace(/^https?:\/\//, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" font-family="Inter">
  <defs>
    <linearGradient id="edge" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="${C.brand}"/>
      <stop offset="1" stop-color="${C.violet}"/>
    </linearGradient>
  </defs>
  <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${C.background}"/>
  ${liquid(CARD_WIDTH, CARD_HEIGHT, seedOf(card.address))}
  <rect x="10" y="10" width="${CARD_WIDTH - 20}" height="${CARD_HEIGHT - 20}" rx="28" fill="none" stroke="url(#edge)" stroke-opacity="0.55" stroke-width="2"/>
  <image href="${brandLogo}" x="56" y="58" width="32" height="36"/>
  <text x="98" y="84" font-size="26" font-weight="700" fill="${C.text}">goton</text>
  <text x="760" y="84" text-anchor="end" font-size="20" font-weight="600" fill="${C.muted}">${escapeXml(card.chainName)}</text>
  ${logo(card)}
  <text x="232" y="232" font-size="54" font-weight="700" fill="${C.text}">${escapeXml(clip(card.name, 18))}</text>
  <text x="232" y="266" font-size="26" font-weight="600" fill="${C.muted}">$${escapeXml(clip(card.symbol, 14))}</text>
  ${badge}
  <text x="56" y="370" font-size="40" font-weight="700" fill="${C.text}">MC ${usd(card.marketCapUsd)}</text>
  ${stage(card)}
  <text x="56" y="520" font-size="20" font-weight="600" fill="${C.muted}">Fixed supply · Liquidity locked forever</text>
  <text x="56" y="556" font-size="18" fill="${C.muted}" font-family="monospace">${card.address}</text>
  <rect x="808" y="130" width="336" height="440" rx="28" fill="${C.background}" fill-opacity="0.72" stroke="url(#edge)" stroke-opacity="0.6" stroke-width="2"/>
  ${qr(card.url, 846, 168, 260)}
  <text x="976" y="480" text-anchor="middle" font-size="24" font-weight="700" fill="${C.text}">Scan to trade</text>
  <rect x="${976 - 150}" y="500" width="300" height="34" rx="17" fill="#ffffff" fill-opacity="0.06"/>
  <text x="976" y="523" text-anchor="middle" font-size="14" font-weight="600" fill="${C.muted}">${escapeXml(clip(shortLink, 38))}</text>
</svg>`;
}
