import { describe, expect, it } from 'vitest';
import { hasForeignPath } from './hasForeignPath';
import { withoutOutsidePaths } from './withoutOutsidePaths';

const HOME = ['', 'Users', 'ada', 'ledger-core', 'refund.ts'].join('/');

describe('a path outside the repository', () => {
  it.each([
    [HOME],
    ['~/notes.txt'],
    ['/etc/hosts'],
    ['/srv/ledger/keys.txt'],
    ['/usr/local/bin/ledger'],
    ['/mnt/data/keys'],
    ['/Library/Keychains/ledger'],
    ['/app/src/refund.ts'],
    ['/home/ada/keys.txt'],
    ['/private/tmp/keys'],
    ['C:\\work\\refund.ts'],
  ])('finds and leaves out %s', (path) => {
    expect(hasForeignPath({ text: `See ${path} there`, known: '' })).toBe(true);
    expect(withoutOutsidePaths({ text: `See ${path} there` })).toBe('See (a path left out) there');
  });

  it.each([['/home/refunds'], ['/private/ledger'], ['/app/refunds'], ['/users/12/refunds']])(
    'leaves %s, a page of the web app',
    (path) => {
      expect(withoutOutsidePaths({ text: `Open ${path} there` })).toBe(`Open ${path} there`);
    },
  );

  it('leaves a path of the repository and one that the thread holds', () => {
    expect(hasForeignPath({ text: 'See ledger-core/src/home/refund.ts:12', known: '' })).toBe(
      false,
    );
    expect(hasForeignPath({ text: 'See /etc/hosts', known: 'my /etc/hosts is odd' })).toBe(false);
  });
});
