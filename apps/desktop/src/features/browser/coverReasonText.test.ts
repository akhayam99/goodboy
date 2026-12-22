import { describe, expect, it } from 'vitest';
import { coverReasonText } from './coverReasonText';

describe('the reason line of a browser cover', () => {
  it.each(['menu', 'dialog', 'tooltip', 'page'] as const)(
    'says Hidden for now under a %s',
    (reason) => {
      expect(coverReasonText({ reason })).toBe('Hidden for now');
    },
  );

  it('says nothing during a drag, so the favicon and the title stand alone', () => {
    expect(coverReasonText({ reason: 'drag' })).toBeNull();
  });
});
