import qrcode from 'qrcode-generator';
import { jazziconSvg } from '@goton/shared-types';
import { gotonCoin, liquid, seedOf } from './card-art.svg';
import type { ChartPoint, PnlCard } from '../application/pnl-card';

/** The card is a link preview: 1200×630, the Open Graph size. */
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const C = {
  background: '#07060a',
  border: '#2a2730',
  text: '#ffffff',
  muted: '#a1a1aa',
  grid: '#17151c',
  brand: '#E7239F',
  violet: '#8B5CF6',
  gain: '#22c55e',
  loss: '#ef4444',
  entry: '#f59e0b',
};

/** The chart's box on the card. */
const CHART = { left: 604, right: 1120, top: 150, bottom: 420 };

/** Text safe inside an XML element, without the control characters XML does not allow. */
export const escapeXml = (text: string) =>
  Array.from(text)
    .filter((c) => c >= ' ')
    .join('')
    .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** At most `max` characters, with an ellipsis when cut. */
export const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** A USD amount: whole dollars from $10K, compact from $1M, two significant digits below $1. */
export function formatUsd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e6) return `$${compact(abs)}`;
  if (abs >= 1e4) return `$${Math.round(abs).toLocaleString('en-US')}`;
  if (abs >= 1 || abs === 0) {
    return `$${abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `$${abs.toPrecision(2)}`;
}

/** 3.7K, 9.6M, 1.2B. */
export function compact(value: number): string {
  for (const [size, unit] of [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ] as const) {
    if (value >= size) return `${(value / size).toFixed(value / size < 100 ? 1 : 0)}${unit}`;
  }
  return value.toFixed(value < 10 ? 2 : 0);
}

/** 0.98%, 5.4%, 5,725%: more decimals for smaller changes, without a sign. */
export function formatPercent(value: number): string {
  const abs = Math.abs(value);
  const digits = abs < 1 ? 2 : abs < 10 ? 1 : 0;
  return `${abs.toLocaleString('en-US', { maximumFractionDigits: digits })}%`;
}

const marketCap = (value: number | null) => (value === null ? '—' : `$${compact(value)}`);

/** The token logo in a rounded square at (x, y), or the token's initial when it has none. */
function tokenLogo(card: PnlCard, x: number, y: number, size: number): string {
  const box = `x="${x}" y="${y}" width="${size}" height="${size}"`;
  const rx = Math.round(size / 4);
  if (card.logo) {
    return `<clipPath id="logo"><rect ${box} rx="${rx}"/></clipPath>
      <image href="${card.logo}" ${box} clip-path="url(#logo)" preserveAspectRatio="xMidYMid slice"/>
      <rect ${box} rx="${rx}" fill="none" stroke="url(#edge)" stroke-width="3"/>`;
  }
  const initial = escapeXml((card.share.token.symbol || card.share.token.name || '?').slice(0, 1));
  return `<rect ${box} rx="${rx}" fill="url(#tile)" stroke="url(#edge)" stroke-width="3"/>
    <text x="${x + size / 2}" y="${y + size / 2 + 13}" text-anchor="middle" font-size="38" font-weight="700" fill="${C.text}">${initial.toUpperCase()}</text>`;
}

/** Inter Bold is about 0.6em wide per character: enough to size pills and fit headline text. */
const textWidth = (text: string, size: number) => text.length * size * 0.6;

/** The left column: token, the PnL headline and three stat tiles. */
function summary(card: PnlCard): string {
  const { token, pnl } = card.share;
  const color = pnl.totalUsd >= 0 ? C.gain : C.loss;
  const total = `${pnl.totalUsd >= 0 ? '+' : '−'}${formatUsd(pnl.totalUsd)}`;
  // The headline fills the 450px column, up to 96px tall.
  const totalSize = Math.min(96, Math.floor(450 / (total.length * 0.6)));
  const symbol = `$${clip(token.symbol, 14)}`;
  const symbolWidth = textWidth(symbol, 18) + 32;

  let percent = '';
  if (pnl.percent !== null) {
    const label = formatPercent(pnl.percent);
    const width = textWidth(label, 26) * 1.08 + 76;
    const up = pnl.percent >= 0;
    percent = `<rect x="56" y="398" width="${width}" height="46" rx="23" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-opacity="0.5"/>
    <path d="${up ? 'M78 428 L88 412 L98 428 Z' : 'M78 412 L88 428 L98 412 Z'}" fill="${color}"/>
    <text x="108" y="430" font-size="26" font-weight="700" fill="${color}">${label}</text>`;
  }

  const holding = pnl.status === 'holding';
  const tiles: Array<[string, string]> = [
    ['Invested', formatUsd(pnl.investedUsd)],
    ['Avg entry', marketCap(pnl.avgEntryMarketCapUsd)],
    holding
      ? ['Market cap', marketCap(pnl.marketCapUsd)]
      : ['Exit', marketCap(pnl.avgExitMarketCapUsd)],
  ];
  const tileWidth = 146;
  const tileSvg = tiles
    .map(([label, value], i) => {
      const x = 56 + i * (tileWidth + 12);
      return `<rect x="${x}" y="470" width="${tileWidth}" height="104" rx="18" fill="#ffffff" fill-opacity="0.04" stroke="${C.border}" stroke-width="1.5"/>
    <text x="${x + 18}" y="506" font-size="15" font-weight="600" letter-spacing="1" fill="${C.muted}">${label.toUpperCase()}</text>
    <text x="${x + 18}" y="548" font-size="${value.length > 7 ? 20 : 24}" font-weight="700" fill="${C.text}">${value}</text>`;
    })
    .join('\n');

  return `${tokenLogo(card, 56, 130, 84)}
    <text x="160" y="168" font-size="34" font-weight="700" fill="${C.text}">${escapeXml(clip(token.name, 16))}</text>
    <rect x="160" y="184" width="${symbolWidth}" height="32" rx="16" fill="#ffffff" fill-opacity="0.07"/>
    <text x="174" y="206" font-size="18" font-weight="600" fill="${C.muted}">${escapeXml(symbol)}</text>
    <text x="56" y="282" font-size="16" font-weight="600" letter-spacing="3" fill="${C.muted}">TOTAL PNL</text>
    <text x="50" y="${282 + totalSize * 0.92}" font-size="${totalSize}" font-weight="700" fill="${color}">${total}</text>
    ${percent}
    ${tileSvg}`;
}

/** The footer of the right column: who shared it, whether they still hold, and the QR code. */
function footer(card: PnlCard): string {
  const { traderName, pnl } = card.share;
  const holding = pnl.status === 'holding';
  const badge = holding ? 'Holding' : 'Sold';
  const badgeWidth = textWidth(badge, 16) + 30;
  // The trader's own photo, or the jazzicon the app shows for them, in a brand ring.
  const cx = CHART.left + 22;
  const photo = card.avatar
    ? `<clipPath id="avatar"><circle cx="${cx}" cy="510" r="22"/></clipPath>
    <image href="${card.avatar}" x="${cx - 22}" y="488" width="44" height="44" clip-path="url(#avatar)" preserveAspectRatio="xMidYMid slice"/>`
    : jazziconSvg(card.share.wallet, cx, 510, 22, 'avatar');
  return `<circle cx="${cx}" cy="510" r="25" fill="url(#edge)"/>
    ${photo}
    <text x="${CHART.left + 58}" y="500" font-size="15" font-weight="600" letter-spacing="1" fill="${C.muted}">SHARED BY</text>
    <text x="${CHART.left + 58}" y="528" font-size="24" font-weight="700" fill="${C.text}">${escapeXml(clip(traderName, 18))}</text>
    <rect x="${CHART.left + 58}" y="544" width="${badgeWidth}" height="28" rx="14" fill="${holding ? C.gain : C.border}" fill-opacity="${holding ? 0.18 : 1}"/>
    <circle cx="${CHART.left + 72}" cy="558" r="4" fill="${holding ? C.gain : C.muted}"/>
    <text x="${CHART.left + 82}" y="564" font-size="16" font-weight="600" fill="${holding ? C.gain : C.text}">${badge}</text>
    ${qr(card.pageUrl, 1040, 470, 104)}`;
}

/** A QR code of the page as one path of dark modules, in a white rounded box at (x, y). */
export function qr(url: string, x: number, y: number, size: number): string {
  const code = qrcode(0, 'M');
  code.addData(url);
  code.make();
  const count = code.getModuleCount();
  const pad = 8;
  const cell = (size - pad * 2) / count;
  let d = '';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (code.isDark(r, c)) {
        d += `M${(x + pad + c * cell).toFixed(2)} ${(y + pad + r * cell).toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`;
      }
    }
  }
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14" fill="#ffffff"/>
    <path d="${d}" fill="${C.background}"/>`;
}

/** Maps chart values to the chart box; a log scale once the values span more than 20×. */
function scales(points: ChartPoint[], extra: number[]) {
  const values = [...points.map((p) => p.marketCapUsd), ...extra].filter((v) => v > 0);
  const times = points.map((p) => p.t);
  const t0 = Math.min(...times);
  const t1 = Math.max(...times, t0 + 1);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (!(lo > 0) || !(hi > 0)) [lo, hi] = [1, 2];
  const log = hi / lo > 20;
  const f = (v: number) => (log ? Math.log(Math.max(v, lo)) : v);
  const [a, b] = hi === lo ? [f(lo) * 0.9, f(hi) * 1.1] : [f(lo), f(hi)];
  const top = CHART.top + 24;
  const bottom = CHART.bottom - 24;
  return {
    x: (t: number) => CHART.left + ((t - t0) / (t1 - t0)) * (CHART.right - CHART.left - 16),
    y: (v: number) => bottom - ((f(v) - a) / (b - a || 1)) * (bottom - top),
  };
}

/**
 * The dashed average-entry line, labelled at the right end (early buys sit on the left), above or
 * below the line: on the side where fewer of the `drawn` points (the line and the markers) fall.
 */
function averageEntry(entryY: number, drawn: Array<{ x: number; y: number }>): string {
  const width = 140;
  const height = 26;
  const left = CHART.right - width - 40;
  const hits = (top: number) =>
    drawn.filter(
      (p) =>
        p.x > left - 14 && p.x < left + width + 14 && p.y > top - 14 && p.y < top + height + 14,
    ).length;
  const above = entryY - height - 6;
  const below = entryY + 6;
  const top =
    below + height > CHART.bottom || (above >= CHART.top && hits(above) <= hits(below))
      ? above
      : below;
  return `<line x1="${CHART.left}" x2="${CHART.right}" y1="${entryY}" y2="${entryY}" stroke="${C.entry}" stroke-width="2" stroke-dasharray="8 8"/>
    <rect x="${left}" y="${top}" width="${width}" height="${height}" rx="6" fill="${C.background}" fill-opacity="0.85"/>
    <text x="${left + width / 2}" y="${top + 19}" text-anchor="middle" font-size="16" font-weight="600" fill="${C.entry}">Average entry</text>`;
}

/** The right column: the market cap since before the first trade, with the wallet's trades. */
function chart(card: PnlCard): string {
  const points = card.chart.filter((p) => p.marketCapUsd > 0);
  const grid = Array.from({ length: 5 }, (_, i) => {
    const y = CHART.top + (i * (CHART.bottom - CHART.top)) / 4;
    return `<line x1="${CHART.left}" x2="${CHART.right}" y1="${y}" y2="${y}" stroke="${C.grid}" stroke-width="2"/>`;
  }).join('');
  if (points.length < 2) return grid;
  const { pnl } = card.share;
  const color = pnl.totalUsd >= 0 ? C.gain : C.loss;
  const entry = pnl.avgEntryMarketCapUsd;
  const { x, y } = scales(points, entry ? [entry] : []);
  const last = points[points.length - 1];
  const first = points[0];
  const linePoints = points.map((p) => ({ x: x(p.t), y: y(p.marketCapUsd) }));
  const line = linePoints.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  const area = `${line.join('')}L${x(last.t).toFixed(1)} ${CHART.bottom}L${x(first.t).toFixed(1)} ${CHART.bottom}Z`;
  const trades = card.trades
    .filter((t) => t.t >= first.t && t.marketCapUsd > 0)
    .map((t) => ({ x: x(Math.min(t.t, last.t)), y: y(t.marketCapUsd), isBuy: t.isBuy }));
  const entryLine = entry ? averageEntry(y(entry), [...linePoints, ...trades]) : '';
  const markers = trades
    .map(
      (
        t,
      ) => `<circle cx="${t.x.toFixed(1)}" cy="${t.y.toFixed(1)}" r="12" fill="${t.isBuy ? C.gain : C.loss}" stroke="${C.background}" stroke-width="2"/>
      <text x="${t.x.toFixed(1)}" y="${(t.y + 5).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="${C.background}">${t.isBuy ? 'B' : 'S'}</text>`,
    )
    .join('');
  return `${grid}
    <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="${color}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </linearGradient>
    <path d="${area}" fill="url(#area)"/>
    <path d="${line.join('')}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
    ${entryLine}
    ${markers}
    <circle cx="${x(last.t)}" cy="${y(last.marketCapUsd)}" r="14" fill="${color}" fill-opacity="0.25"/>
    <circle cx="${x(last.t)}" cy="${y(last.marketCapUsd)}" r="7" fill="${color}"/>`;
}

/**
 * The PnL card as an SVG document; `brandLogo` is the white Goton mark and `coinLogo` the pink
 * one on the coin, both as image hrefs.
 */
export function pnlCardSvg(
  card: PnlCard,
  brandLogo: string,
  siteHost: string,
  coinLogo = brandLogo,
): string {
  const glow = card.share.pnl.totalUsd >= 0 ? C.gain : C.loss;
  const dots = Array.from({ length: 12 }, (_, r) =>
    Array.from(
      { length: 20 },
      (_, c) =>
        `<circle cx="${24 + c * 60}" cy="${24 + r * 54}" r="1.4" fill="#ffffff" fill-opacity="0.05"/>`,
    ).join(''),
  ).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" font-family="Inter">
  <defs>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${glow}" stop-opacity="0.26"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="edge" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="${C.brand}"/>
      <stop offset="1" stop-color="${C.violet}"/>
    </linearGradient>
    <linearGradient id="tile" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#1c1622"/>
      <stop offset="1" stop-color="#110e15"/>
    </linearGradient>
  </defs>
  <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${C.background}"/>
  ${liquid(CARD_WIDTH, CARD_HEIGHT, seedOf(card.share.token.address))}
  <g opacity="0.6">${gotonCoin(1000, 270, 165, coinLogo)}</g>
  ${dots}
  <circle cx="200" cy="360" r="360" fill="url(#glow)"/>
  <rect x="10" y="10" width="${CARD_WIDTH - 20}" height="${CARD_HEIGHT - 20}" rx="28" fill="none" stroke="url(#edge)" stroke-opacity="0.55" stroke-width="2"/>
  <image href="${brandLogo}" x="56" y="44" width="32" height="36"/>
  <text x="98" y="70" font-size="26" font-weight="700" fill="${C.text}">Goton</text>
  <text x="188" y="70" font-size="18" font-weight="600" fill="${C.muted}">${escapeXml(siteHost)}</text>
  <rect x="${CHART.left - 24}" y="${CHART.top - 30}" width="${CHART.right - CHART.left + 48}" height="${
    CHART.bottom - CHART.top + 54
  }" rx="24" fill="${C.background}" fill-opacity="0.6" stroke="${C.border}" stroke-width="1.5"/>
  <text x="${CHART.left}" y="${CHART.top - 4}" font-size="15" font-weight="600" letter-spacing="1" fill="${C.muted}">MARKET CAP SINCE ENTRY</text>
  ${summary(card)}
  ${chart(card)}
  ${footer(card)}
</svg>`;
}
