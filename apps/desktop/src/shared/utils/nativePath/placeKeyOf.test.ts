import { describe, expect, it } from 'vitest';
import { isAbsolutePath, placeKeyOf } from '@goodboy/types/helpers';

describe('placeKeyOf', () => {
  it('gives every spelling of a windows folder the same key', () => {
    const key = placeKeyOf({ path: 'C:\\Work\\Ledger-Core' });
    for (const path of [
      'C:/Work/Ledger-Core',
      'c:\\work\\ledger-core\\',
      '\\\\?\\C:\\Work\\Ledger-Core',
      '//?/C:/Work/Ledger-Core',
      'C:\\Work\\.\\Ledger-Core',
    ]) {
      expect(placeKeyOf({ path })).toBe(key);
    }
    expect(placeKeyOf({ path: 'C:\\Work\\Ledger-Core-Two' })).not.toBe(key);
    expect(placeKeyOf({ path: 'D:\\Work\\Ledger-Core' })).not.toBe(key);
  });

  it('keeps a network folder apart from a disk', () => {
    expect(placeKeyOf({ path: '\\\\?\\UNC\\Harborline\\work' })).toBe(
      placeKeyOf({ path: '\\\\harborline\\work\\' }),
    );
    expect(placeKeyOf({ path: '\\\\harborline\\work' })).toBe('//harborline/work');
  });

  it('keeps the case of a unix folder and only drops its last slashes', () => {
    expect(placeKeyOf({ path: '/work/Ledger-Core//' })).toBe('/work/Ledger-Core');
    expect(placeKeyOf({ path: '/work/a\\b' })).toBe('/work/a\\b');
    expect(placeKeyOf({ path: '/' })).toBe('/');
  });
});

describe('isAbsolutePath', () => {
  it.each(['/work/ledger-core', 'C:\\work', 'c:/work', '\\\\?\\C:\\work', '\\\\harborline\\work'])(
    'takes %s as whole',
    (path) => {
      expect(isAbsolutePath({ path })).toBe(true);
    },
  );

  it.each(['work/ledger-core', 'src\\main.rs', '~/work', 'C:', 'c:notes.md', ''])(
    'takes %s as a part',
    (path) => {
      expect(isAbsolutePath({ path })).toBe(false);
    },
  );
});
