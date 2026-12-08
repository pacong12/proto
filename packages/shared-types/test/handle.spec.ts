import { describe, expect, it } from 'vitest';
import { checkHandle, getUserIdentity, normalizeHandle } from '../src';

const reasonOf = (raw: string) => {
  const check = checkHandle(raw);
  return check.ok ? 'ok' : check.reason;
};

describe('custom usernames (handles)', () => {
  it('normalizes case, spaces and a leading @', () => {
    expect(normalizeHandle('  @GotonDev ')).toBe('gotondev');
    expect(checkHandle('@Nova_Trader')).toEqual({ ok: true, handle: 'nova_trader' });
  });

  it('enforces length and characters', () => {
    expect(reasonOf('ab')).toBe('length');
    expect(reasonOf('a'.repeat(21))).toBe('length');
    expect(reasonOf('a'.repeat(20))).toBe('ok');
    expect(reasonOf('nova.trader')).toBe('charset');
    expect(reasonOf('nova trader')).toBe('charset');
  });

  it('needs letters or digits at both ends and no doubled separators', () => {
    expect(reasonOf('_nova')).toBe('edges');
    expect(reasonOf('nova-')).toBe('edges');
    expect(reasonOf('no--va')).toBe('edges');
    expect(reasonOf('no-va_1')).toBe('ok');
  });

  it('refuses names that look like an address or a generated username', () => {
    expect(reasonOf('0xabc')).toBe('address');
    expect(reasonOf('0x1234567890')).toBe('address');
    // Long generated names already fail on length; short ones on their shape.
    const generated = getUserIdentity('0x1234567890abcdef1234567890abcdef12345678').slug;
    expect(checkHandle(generated).ok).toBe(false);
    expect(reasonOf('novaquartztitan-f0f4')).toBe('pseudonym');
    // The bare words and the bare tag of a generated name resolve to wallets too.
    const { name, tag } = getUserIdentity('0x1234567890abcdef1234567890abcdef12345678');
    if (name.length <= 20) expect(reasonOf(name)).toBe('pseudonym');
    expect(reasonOf(`x${tag}`)).toBe('ok');
    expect(reasonOf('beef')).toBe('pseudonym');
    expect(reasonOf('novaquartztitan')).toBe('pseudonym');
    // Ordinary names that merely contain those words stay available.
    expect(reasonOf('novatrader')).toBe('ok');
  });

  it('reserves app routes, staff words and the brand', () => {
    for (const name of ['launchpad', 'create', 'token', 'profile', 'api', 'admin', 'support']) {
      expect(reasonOf(name)).toBe('reserved');
    }
    expect(reasonOf('gotonfun')).toBe('brand');
    expect(reasonOf('Goton')).toBe('brand');
  });
});
