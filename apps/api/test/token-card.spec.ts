import { describe, expect, it } from 'vitest';
import { ROBINHOOD_CHAIN } from '@goton/shared-types';
import { renderCardPng, BRAND_LOGO } from '../src/modules/pnl';
import { TokenCardService, tokenCardSvg, type TokenCard } from '../src/modules/token-card';
import { server } from '../src/server';

const TOKEN = '0x00000000000000000000000000000000000000a1' as const;

function service(overrides: Record<string, unknown> = {}) {
  const rendered: TokenCard[] = [];
  const svc = new TokenCardService({
    getTokenByAddress: {
      execute: async (address: string) =>
        address === TOKEN
          ? ({
              token: {
                address: TOKEN,
                name: 'Cat <script>',
                symbol: 'CAT',
                logo: '',
                pairedToken: ROBINHOOD_CHAIN.contracts.weth,
                version: 'v2',
                isGraduated: false,
                ...overrides,
              },
              marketData: { marketCapUsd: 4200, graduationProgress: 0.42, isGraduated: false },
            } as never)
          : null,
    },
    images: { pngDataUrl: async () => null },
    render: (card) => {
      rendered.push(card);
      return new Uint8Array([1]);
    },
    site: { appUrl: 'https://goton.fun' },
  });
  return { svc, rendered };
}

describe('TokenCardService', () => {
  it('builds the card with the curve progress and a referral link to the token page', async () => {
    const { svc } = service();
    const card = await svc.card(TOKEN, 'alice');
    expect(card).toMatchObject({
      stage: 'curve',
      progress: 0.42,
      chainName: ROBINHOOD_CHAIN.name,
      official: null,
      url: `https://goton.fun/token/${TOKEN}?ref=alice`,
    });
  });

  it('drops a malformed referral code and reports graduated and pool tokens', async () => {
    expect((await service().svc.card(TOKEN, '"><svg')).url).toBe(
      `https://goton.fun/token/${TOKEN}`,
    );
    expect((await service({ isGraduated: true }).svc.card(TOKEN)).stage).toBe('graduated');
    expect((await service({ version: 'v4' }).svc.card(TOKEN)).stage).toBe('pool');
  });

  it('escapes the token name and renders a PNG', async () => {
    const card = await service().svc.card(TOKEN);
    const svg = tokenCardSvg(card, BRAND_LOGO);
    expect(svg).not.toContain('<script>');
    const png = await renderCardPng(svg);
    expect(png.byteLength).toBeGreaterThan(1000);
    expect([...png.slice(1, 4)].map((b) => String.fromCharCode(b)).join('')).toBe('PNG');
  });
});

describe('GET /api/tokens/:address/card.png', () => {
  it('answers 404 for a token goton does not know', async () => {
    const res = await server.fetch(
      new Request(`http://localhost:3001/api/tokens/0x${'9'.repeat(40)}/card.png`),
    );
    expect(res.status).toBe(404);
  });
});
