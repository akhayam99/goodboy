import { describe, expect, it } from 'vitest';
import { expandHome } from './expandHome';
import { tildePath } from './tildePath';

const HOME = 'C:\\Users\\Rowan Vale';

describe('tildePath', () => {
  it('shows a windows home as a tilde whatever the case or separator', () => {
    expect(tildePath({ path: `${HOME}\\work\\ledger-core`, home: HOME })).toBe(
      '~\\work\\ledger-core',
    );
    expect(tildePath({ path: 'c:/users/rowan vale/.goodboy/wt/1a2b3c4d', home: HOME })).toBe(
      '~\\.goodboy\\wt\\1a2b3c4d',
    );
    expect(tildePath({ path: `${HOME}\\`, home: HOME })).toBe('~');
    expect(tildePath({ path: `${HOME} old\\work`, home: HOME })).toBe(`${HOME} old\\work`);
    expect(tildePath({ path: 'D:\\work', home: HOME })).toBe('D:\\work');
  });

  it('shows a unix home as a tilde', () => {
    expect(tildePath({ path: '/Users/mock/work/a', home: '/Users/mock' })).toBe('~/work/a');
    expect(tildePath({ path: '/Users/mock', home: '/Users/mock' })).toBe('~');
    expect(tildePath({ path: '/Users/mockery/a', home: '/Users/mock' })).toBe('/Users/mockery/a');
    expect(tildePath({ path: '/work/a', home: null })).toBe('/work/a');
  });
});

describe('expandHome', () => {
  it('opens a tilde in the spelling of the home folder', () => {
    expect(expandHome({ text: '~\\work\\ledger-core', home: HOME })).toBe(
      `${HOME}\\work\\ledger-core`,
    );
    expect(expandHome({ text: ' ~/work/ledger-core ', home: HOME })).toBe(
      `${HOME}\\work\\ledger-core`,
    );
    expect(expandHome({ text: '~/work/a', home: '/Users/mock' })).toBe('/Users/mock/work/a');
    expect(expandHome({ text: '~', home: '/Users/mock' })).toBe('/Users/mock');
    expect(expandHome({ text: '~work/a', home: '/Users/mock' })).toBe('~work/a');
  });
});
