import { describe, expect, it } from 'vitest';
import { readSecret } from '../src/core/secrets';

const files: Record<string, string> = {
  '/run/secrets/key': '0xabc\n',
  '/run/secrets/empty': '\n',
};
const readFile = (path: string) => {
  if (!(path in files)) throw new Error('ENOENT');
  return files[path]!;
};

describe('readSecret', () => {
  it('prefers the mounted file over the variable, trimmed', () => {
    const env = { KEY_FILE: '/run/secrets/key', KEY: '0xenv' };
    expect(readSecret('KEY', env, readFile)).toBe('0xabc');
  });

  it('falls back to the variable when no file is named', () => {
    expect(readSecret('KEY', { KEY: ' 0xenv ' }, readFile)).toBe('0xenv');
    expect(readSecret('KEY', { KEY_FILE: '  ', KEY: '0xenv' }, readFile)).toBe('0xenv');
  });

  it('reads blank as unset', () => {
    expect(readSecret('KEY', {}, readFile)).toBeUndefined();
    expect(readSecret('KEY', { KEY: '' }, readFile)).toBeUndefined();
    expect(readSecret('KEY', { KEY_FILE: '/run/secrets/empty' }, readFile)).toBeUndefined();
  });

  it('throws when the named file cannot be read, without leaking a value', () => {
    expect(() => readSecret('KEY', { KEY_FILE: '/run/secrets/missing' }, readFile)).toThrow(
      'KEY_FILE is set but /run/secrets/missing cannot be read',
    );
  });
});
