import { describe, expect, it } from 'vitest';
import { autoNeedRefusalOf } from './roleTools';

describe('closing a pull request review thread', () => {
  it('stays scribe work', () => {
    for (const text of [
      'Close the pull request review thread on payments-api.',
      'Close the pull request comment from Robin Hale.',
      'Closing the PR discussion once Acme confirms.',
    ]) {
      expect(autoNeedRefusalOf({ role: 'scribe', texts: [text] }), text).toBeNull();
    }
  });

  it('still refuses closing the pull request itself', () => {
    expect(
      autoNeedRefusalOf({ role: 'scribe', texts: ['Close the pull request for ledger-core.'] }),
    ).not.toBeNull();
  });
});
