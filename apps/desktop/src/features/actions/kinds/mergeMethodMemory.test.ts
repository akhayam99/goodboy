// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { mergeMethodMemory } from './mergeMethodMemory';

const HOSTS = [
  'https://github.com/harborline/payments-api/pull/318',
  'https://gitlab.com/northwind/ledger-core/-/merge_requests/57',
  'https://bitbucket.org/acme/notify-relay/pull-requests/9',
];

beforeEach(() => localStorage.clear());

describe('the last way to merge', () => {
  it.each(HOSTS)('is kept for the repository of %s, not for the request', (url) => {
    mergeMethodMemory.write({ url, method: 'rebase' });

    expect(mergeMethodMemory.read({ url: url.replace(/\d+$/, '999') })).toBe('rebase');
    expect(HOSTS.filter((other) => mergeMethodMemory.read({ url: other }) !== null)).toEqual([url]);
  });

  it('keeps and reads nothing for a value it does not know', () => {
    mergeMethodMemory.write({ url: 'https://example.invalid', method: 'merge' });
    mergeMethodMemory.write({ url: null, method: 'merge' });

    expect(localStorage.length).toBe(0);
    localStorage.setItem(
      'goodboy:merge-method:v1:https://github.com/harborline/payments-api',
      'octopus',
    );
    expect(mergeMethodMemory.read({ url: HOSTS[0] ?? null })).toBeNull();
  });
});
