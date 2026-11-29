import { describe, expect, it } from 'vitest';
import { isMeetingStackedOf } from './meetingLayoutOf';

describe('isMeetingStackedOf', () => {
  it('stacks the side column under the text below 720 and not at 720', () => {
    expect(isMeetingStackedOf({ width: 719 })).toBe(true);
    expect(isMeetingStackedOf({ width: 720 })).toBe(false);
  });

  it('keeps two columns until the page has been measured', () => {
    expect(isMeetingStackedOf({ width: null })).toBe(false);
  });
});
