import { describe, expect, it } from 'vitest';
import { phoneReasonOf } from './phoneReasonOf';

describe('phoneReasonOf', () => {
  it('sends a browser ask as an approval, because a phone fails on a reason it does not know', () => {
    expect(phoneReasonOf({ reason: 'browser-ask' })).toBe('needs-approval');
  });

  it.each(['open-question', 'needs-approval', 'slack-reply-waiting', 'ci-failed'] as const)(
    'sends %s as it is',
    (reason) => {
      expect(phoneReasonOf({ reason })).toBe(reason);
    },
  );
});
