import { describe, expect, it } from 'vitest';
import { generateJazzicon, getUserIdentity } from '@goton/shared-types';
import { server } from '../src/server';
import { InviteCardService, type InviteCard } from '../src/modules/referrals';
import { inviteCardSvg } from '../src/modules/referrals/infrastructure/invite-card.svg';

const WALLET = '0x00000000000000000000000000000000000c0ffe';

function service(
  profile: { displayName: string; avatarUrl: string } | null,
  count: number,
  handle: string | null = null,
) {
  return new InviteCardService({
    profiles: { getProfile: async () => profile as never, getHandle: async () => handle },
    referrals: { getReferralStats: async () => ({ count, referees: [] }) },
    images: { pngDataUrl: async () => 'data:image/png;base64,AAAA' },
    render: () => new Uint8Array(),
    site: { appUrl: 'https://goton.fun' },
  });
}

describe('InviteCardService', () => {
  it('uses the saved name and photo, and links with the wallet slug', async () => {
    const card = await service({ displayName: 'Muting', avatarUrl: 'ipfs://bafy' }, 3).card(WALLET);
    expect(card).toEqual({
      wallet: WALLET,
      name: 'Muting',
      handle: null,
      avatar: 'data:image/png;base64,AAAA',
      referred: 3,
      inviteUrl: `https://goton.fun/?ref=${getUserIdentity(WALLET).slug}`,
    });
  });

  it('shows and links the custom username', async () => {
    const named = await service(
      { displayName: 'GOTON OFFICIAL', avatarUrl: '' },
      0,
      'gotonfun',
    ).card(WALLET);
    expect(named).toMatchObject({
      name: 'GOTON OFFICIAL',
      handle: 'gotonfun',
      inviteUrl: 'https://goton.fun/?ref=gotonfun',
    });
    // Without a display name the username is the name.
    expect((await service(null, 0, 'gotonfun').card(WALLET)).name).toBe('gotonfun');
  });

  it('falls back to the wallet pseudonym and its jazzicon without a profile', async () => {
    const card = await service(null, 0).card(WALLET);
    expect(card.name).toBe(getUserIdentity(WALLET).name);
    expect(card.avatar).toBeNull();
  });
});

describe('inviteCardSvg', () => {
  const card: InviteCard = {
    wallet: WALLET,
    name: '<b>&evil',
    handle: null,
    avatar: null,
    referred: 1,
    inviteUrl: 'https://goton.fun/?ref=x',
  };

  it('escapes the name and says how many joined', () => {
    const svg = inviteCardSvg(card, 'data:,', 'goton.fun');
    expect(svg).not.toContain('<b>');
    expect(svg).toContain('&#60;b&#62;&#38;evil');
    expect(svg).toContain('friend has');
  });

  it('draws the photo, or the jazzicon the app shows', () => {
    const withPhoto = inviteCardSvg(
      { ...card, avatar: 'data:image/png;base64,AAAA' },
      'data:,',
      'goton.fun',
    );
    expect(withPhoto).toContain('href="data:image/png;base64,AAAA"');
    const without = inviteCardSvg(card, 'data:,', 'goton.fun');
    expect(without).toContain(`fill="${generateJazzicon(WALLET).backgroundColor}"`);
  });

  it('puts the custom username next to the invite line', () => {
    const svg = inviteCardSvg(
      { ...card, name: 'GOTON OFFICIAL', handle: 'gotonfun' },
      'data:,',
      'goton.fun',
    );
    expect(svg).toContain('@gotonfun · invites you to Goton');
    const same = inviteCardSvg(
      { ...card, name: 'gotonfun', handle: 'gotonfun' },
      'data:,',
      'goton.fun',
    );
    expect(same).not.toContain('@gotonfun');
  });

  it('leaves the joined line out at zero', () => {
    expect(inviteCardSvg({ ...card, referred: 0 }, 'data:,', 'goton.fun')).not.toContain('joined');
  });
});

describe('GET /api/referrals/:wallet/card.png', () => {
  // Rendering is CPU-heavy and slow when every test file runs in parallel (with coverage, in CI).
  it('returns a PNG', async () => {
    const res = await server.fetch(
      new Request(`http://localhost:3001/api/referrals/${WALLET}/card.png`),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(bytes.slice(1, 4), (b) => String.fromCharCode(b)).join('')).toBe('PNG');
  }, 30_000);
});
