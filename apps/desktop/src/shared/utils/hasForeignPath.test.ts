import { describe, expect, it } from 'vitest';
import { hasForeignPath } from './hasForeignPath';
import { withoutOutsidePaths } from './withoutOutsidePaths';

const ADA = ['', 'Users', 'ada'].join('/');
const HOME = `${ADA}/ledger-core/refund.ts`;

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
    ['/data/ledger/keys.txt'],
    ['/run/secrets/key'],
    ['/proc/1/environ'],
    ['$HOME/.ssh/id_rsa'],
    ['../../other/keys.txt'],
    ['../../../other/keys.txt'],
    [`${ADA}/My Files/Northwind/keys.txt`],
    [`${ADA}/My Old Files/Northwind Ltd/keys.txt:12`],
    [`${ADA}/Files/my keys.txt`],
    ['/home/ada/my files/keys.pem'],
    ['C:\\Users\\Ada Teller\\Northwind\\keys.txt'],
  ])('finds and leaves out %s', (path) => {
    expect(hasForeignPath({ text: `See ${path} there`, known: '' })).toBe(true);
    expect(withoutOutsidePaths({ text: `See ${path} there` })).toBe('See (a path left out) there');
  });

  it.each([
    [`${ADA}/ledger and src/refund.ts`, 'and src/refund.ts'],
    [`${ADA}/ledger. Then src/refund.ts`, 'Then src/refund.ts'],
    [`${ADA}/ledger, Refund.ts`, 'Refund.ts'],
    [`${ADA}/keys.txt src/refund.ts`, 'src/refund.ts'],
    [`${ADA}/My Files/keys.txt Refund.ts`, 'Refund.ts'],
    [`${ADA}/ledger refund.total is wrong`, 'refund.total is wrong'],
    [`${ADA}/ledger\nsrc/refund.ts`, 'src/refund.ts'],
    ['/etc/ledger src/refund.ts', 'src/refund.ts'],
  ])('eats no word after the path in %j', (text, rest) => {
    expect(withoutOutsidePaths({ text })).toMatch(/^\(a path left out\)[\s\S]/);
    expect(withoutOutsidePaths({ text }).endsWith(rest)).toBe(true);
  });

  it('leaves two pages between backticks, whatever comes after', () => {
    const text = 'The routes `/home/refunds`,`/home/orders`/list fail';
    expect(withoutOutsidePaths({ text })).toBe(text);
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
