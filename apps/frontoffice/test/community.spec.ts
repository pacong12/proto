import { describe, expect, it } from 'vitest';
import { authorLabel, authorPath, communityErrorMessage } from '../src/lib/community';

const address = `0x${'ab'.repeat(20)}`;

describe('community helpers', () => {
  it('labels an author by handle, else by short address', () => {
    expect(authorLabel({ address, handle: 'alice' })).toBe('@alice');
    expect(authorLabel({ address, handle: null })).toBe('0xabab…abab');
  });

  it('links to the profile by handle, else by address', () => {
    expect(authorPath({ address, handle: 'alice' })).toBe('/u/alice');
    expect(authorPath({ address, handle: null })).toBe(`/u/${address}`);
  });

  it('shows the server message without the API status prefix', () => {
    expect(communityErrorMessage(new Error('API 400: Links to other sites are not allowed'))).toBe(
      'Links to other sites are not allowed',
    );
    expect(communityErrorMessage('plain')).toBe('plain');
  });
});
