import { describe, expect, it } from 'vitest';
import { joinedActsOf } from './joinedActsOf';

describe('several acts in one line', () => {
  it('says a shared verb once', () => {
    expect(joinedActsOf({ texts: ['Merge payments-api#318', 'Merge ledger-core#57'] })).toBe(
      'Merge payments-api#318 and ledger-core#57',
    );
    expect(joinedActsOf({ texts: ['Merge #318', 'Merge #57', 'Merge #9'] })).toBe(
      'Merge #318, #57 and #9',
    );
  });

  it('keeps each verb when they differ', () => {
    expect(joinedActsOf({ texts: ['Merged #318', 'Archived Retry the webhook'] })).toBe(
      'Merged #318 and archived Retry the webhook',
    );
  });

  it('leaves one act as it is', () => {
    expect(joinedActsOf({ texts: ['Merged #318'] })).toBe('Merged #318');
    expect(joinedActsOf({ texts: [] })).toBe('');
  });
});
