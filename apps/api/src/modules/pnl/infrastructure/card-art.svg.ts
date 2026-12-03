/**
 * Background art shared by the server-rendered cards (PnL, invite): a liquid wash like the app's
 * WebGL background, drawn with SVG filters, and the 3D Goton coin of the landing page.
 * resvg renders feTurbulence, feDisplacementMap and feGaussianBlur, so both stay static PNG.
 */

const BRAND = '#E7239F';
const VIOLET = '#8B5CF6';
const DEEP = '#3B0764';

/** A seed from a string (an address), so each card's liquid has its own shape. */
export function seedOf(text: string): number {
  let h = 7;
  for (const c of text.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h;
}

/**
 * The liquid layer for a `width`×`height` card: a soft brand wash, then glossy ribbons of pink and
 * violet liquid (noise-warped, gooey-thresholded and lit for a wet sheen), darkened toward
 * `readableSide` so text there keeps its contrast.
 */
export function liquid(
  width: number,
  height: number,
  seed: number,
  readableSide: 'left' | 'right' = 'left',
): string {
  const fade = readableSide === 'left' ? ['0.86', '0.45', '0.0'] : ['0.0', '0.45', '0.86'];
  const w = width;
  const h = height;
  return `<defs>
      <filter id="liquid-wash" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.003 0.005" numOctaves="2" seed="${seed}" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="300" xChannelSelector="R" yChannelSelector="G" result="warped"/>
        <feGaussianBlur in="warped" stdDeviation="40"/>
      </filter>
      <filter id="liquid-gloss" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.0045 0.0065" numOctaves="2" seed="${seed + 11}" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="220" xChannelSelector="R" yChannelSelector="G" result="warped"/>
        <feGaussianBlur in="warped" stdDeviation="16" result="soft"/>
        <feColorMatrix in="soft" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo"/>
        <feGaussianBlur in="goo" stdDeviation="9" result="bump"/>
        <feSpecularLighting in="bump" surfaceScale="7" specularConstant="1.05" specularExponent="26" lighting-color="#ffffff" result="spec">
          <feDistantLight azimuth="235" elevation="52"/>
        </feSpecularLighting>
        <feComposite in="spec" in2="goo" operator="in" result="shine"/>
        <feComposite in="goo" in2="shine" operator="arithmetic" k1="0" k2="1" k3="0.85" k4="0"/>
      </filter>
      <linearGradient id="liquid-a" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stop-color="#ff5cc8"/>
        <stop offset="0.5" stop-color="${BRAND}"/>
        <stop offset="1" stop-color="#7c1d6f"/>
      </linearGradient>
      <linearGradient id="liquid-b" x1="0" x2="1" y1="1" y2="0">
        <stop offset="0" stop-color="#4c1d95"/>
        <stop offset="0.55" stop-color="${VIOLET}"/>
        <stop offset="1" stop-color="#c4b5fd"/>
      </linearGradient>
      <linearGradient id="liquid-fade" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#07060a" stop-opacity="${fade[0]}"/>
        <stop offset="0.5" stop-color="#07060a" stop-opacity="${fade[1]}"/>
        <stop offset="1" stop-color="#07060a" stop-opacity="${fade[2]}"/>
      </linearGradient>
    </defs>
    <g filter="url(#liquid-wash)" opacity="0.8">
      <ellipse cx="${w * 0.8}" cy="${h * 0.2}" rx="${w * 0.3}" ry="${h * 0.45}" fill="${BRAND}" fill-opacity="0.55"/>
      <ellipse cx="${w * 0.55}" cy="${h * 0.9}" rx="${w * 0.35}" ry="${h * 0.35}" fill="${VIOLET}" fill-opacity="0.5"/>
      <ellipse cx="${w * 0.2}" cy="${h * 0.25}" rx="${w * 0.25}" ry="${h * 0.4}" fill="${DEEP}" fill-opacity="0.8"/>
    </g>
    <g filter="url(#liquid-gloss)" opacity="0.92">
      <path d="M${w * 0.42} ${h * 1.1} C ${w * 0.55} ${h * 0.7}, ${w * 0.62} ${h * 0.55}, ${w * 0.78} ${h * 0.5} S ${w * 1.02} ${h * 0.2}, ${w * 1.1} ${h * -0.1}" fill="none" stroke="url(#liquid-a)" stroke-width="${h * 0.2}" stroke-linecap="round"/>
      <path d="M${w * 0.6} ${h * 1.15} C ${w * 0.75} ${h * 0.95}, ${w * 0.85} ${h * 0.85}, ${w * 1.1} ${h * 0.7}" fill="none" stroke="url(#liquid-b)" stroke-width="${h * 0.16}" stroke-linecap="round"/>
      <path d="M${w * 0.7} ${h * -0.1} C ${w * 0.74} ${h * 0.1}, ${w * 0.86} ${h * 0.14}, ${w * 0.98} ${h * 0.08}" fill="none" stroke="url(#liquid-b)" stroke-width="${h * 0.1}" stroke-linecap="round"/>
      <circle cx="${w * 0.9}" cy="${h * 0.45}" r="${h * 0.07}" fill="url(#liquid-a)"/>
      <circle cx="${w * 0.52}" cy="${h * 0.62}" r="${h * 0.045}" fill="url(#liquid-b)"/>
    </g>
    <rect width="${w}" height="${h}" fill="url(#liquid-fade)"/>`;
}

/**
 * The Goton coin centred on (cx, cy) with radius `r`: a pearl face with the pink mark, a stacked
 * rim for depth, a sheen, and a soft shadow. `logo` is the pink mark as an image href; `id`
 * prefixes its gradients so two coins can share an SVG.
 */
export function gotonCoin(cx: number, cy: number, r: number, logo: string, id = 'coin'): string {
  const depth = Math.max(6, Math.round(r * 0.14));
  const rim = Array.from({ length: depth }, (_, i) => {
    const k = depth - i;
    return `<circle cx="${(cx + k * 0.55).toFixed(1)}" cy="${(cy + k * 0.9).toFixed(1)}" r="${r}" fill="url(#${id}-rim)"/>`;
  }).join('');
  const logoW = r * 0.82;
  const logoH = logoW * (1674 / 1535);
  return `<defs>
      <radialGradient id="${id}-face" cx="0.3" cy="0.2" r="1.1">
        <stop offset="0" stop-color="#ffffff"/>
        <stop offset="0.45" stop-color="#f1eef6"/>
        <stop offset="1" stop-color="#d9d3e4"/>
      </radialGradient>
      <radialGradient id="${id}-inner" cx="0.35" cy="0.25" r="1">
        <stop offset="0" stop-color="#fbfaff"/>
        <stop offset="0.7" stop-color="#ece8f3"/>
      </radialGradient>
      <linearGradient id="${id}-rim" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#bdb5cc"/>
        <stop offset="0.4" stop-color="#e9e5f0"/>
        <stop offset="1" stop-color="#a79fb8"/>
      </linearGradient>
      <linearGradient id="${id}-sheen" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.6"/>
        <stop offset="0.38" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
      <filter id="${id}-shadow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="${(r * 0.12).toFixed(1)}"/>
      </filter>
    </defs>
    <ellipse cx="${cx + r * 0.1}" cy="${cy + r * 1.18}" rx="${r * 0.72}" ry="${r * 0.13}" fill="#000000" fill-opacity="0.55" filter="url(#${id}-shadow)"/>
    <circle cx="${cx}" cy="${cy}" r="${r * 1.3}" fill="${BRAND}" fill-opacity="0.18" filter="url(#${id}-shadow)"/>
    ${rim}
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id}-face)" stroke="#ffffff" stroke-opacity="0.85" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="${r * 0.82}" fill="url(#${id}-inner)" stroke="#7864a0" stroke-opacity="0.18" stroke-width="1.5"/>
    <image href="${logo}" x="${(cx - logoW / 2).toFixed(1)}" y="${(cy - logoH / 2).toFixed(1)}" width="${logoW.toFixed(1)}" height="${logoH.toFixed(1)}"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id}-sheen)"/>`;
}
