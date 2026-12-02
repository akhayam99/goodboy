import { describe, expect, it } from 'vitest';
import type { ApprovalOnWordRefusal } from './approvalOnWordOf';
import { approvalRefusalTextOf } from './approvalRefusalText';

const REASONS: ReadonlyArray<ApprovalOnWordRefusal> = [
  'unknown_plan',
  'stale_revision',
  'no_message',
  'not_owner_message',
  'older_than_revision',
  'not_latest_message',
  'not_read_yet',
];

describe('approvalRefusalTextOf', () => {
  it('gives each reason its own sentence that says the plan was not approved', () => {
    const texts = REASONS.map((reason) => approvalRefusalTextOf({ reason }));

    expect(new Set(texts).size).toBe(REASONS.length);
    texts.forEach((text) => expect(text).toContain('The plan was not approved'));
  });

  it('names the real cause instead of blaming the latest message', () => {
    expect(approvalRefusalTextOf({ reason: 'no_message' })).toContain('not one the app knows');
    expect(approvalRefusalTextOf({ reason: 'not_owner_message' })).toContain(
      'not written by the user',
    );
    expect(approvalRefusalTextOf({ reason: 'not_read_yet' })).toContain('has not reached you');
  });
});
