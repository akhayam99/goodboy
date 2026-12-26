import { describe, expect, it } from 'vitest';
import { mailItemUrlOf } from './mailItemUrlOf';

describe('the address of the item a mail is about', () => {
  it.each([
    ['github:harborline/ledger-core#12', 'https://github.com/harborline/ledger-core/issues/12'],
    [
      'github:harborline/ledger-core@ak/fix',
      'https://github.com/harborline/ledger-core/actions?query=branch%3Aak%2Ffix',
    ],
    [
      'gitlab:harborline/platform/notify-relay!4',
      'https://gitlab.com/harborline/platform/notify-relay/-/merge_requests/4',
    ],
    ['gitlab:harborline/ledger-core#7', 'https://gitlab.com/harborline/ledger-core/-/issues/7'],
    [
      'gitlab:harborline/ledger-core@main',
      'https://gitlab.com/harborline/ledger-core/-/pipelines?ref=main',
    ],
  ])('opens %s', (item, url) => {
    expect(mailItemUrlOf({ item })).toBe(url);
  });

  it.each(['github:harborline/platform/ledger-core#12', 'gitlab:harborline', 'mail text'])(
    'has none for %s',
    (item) => {
      expect(mailItemUrlOf({ item })).toBeNull();
    },
  );
});
