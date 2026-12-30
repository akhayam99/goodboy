// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { formatDate } from '../../../shared/utils/time/formatDate';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { slackDateTextOf } from './slackDateTextOf';

const AT = 1_782_000_000_000;
const SECONDS = '1782000000';

describe('slackDateTextOf', () => {
  it.each([
    ['{date_num}', formatDate({ at: AT })],
    ['{date_long_pretty} at {time}', `${formatDate({ at: AT })} at ${formatClock({ at: AT })}`],
    ['since {ago}', `since ${formatDateTime({ at: AT })}`],
    ['no token', 'no token'],
    ['{unheard_of}', '{unheard_of}'],
  ])('writes %s the way the app writes a date', (format, expected) => {
    expect(slackDateTextOf({ seconds: SECONDS, format })).toBe(expected);
  });

  it('writes the seconds only when asked', () => {
    expect(slackDateTextOf({ seconds: SECONDS, format: '{time_secs}' })).toMatch(
      /^\d{2}:\d{2}:\d{2}$/,
    );
  });

  it.each(['', 'soon', '-1', '9999999999999'])('has no words for the time "%s"', (seconds) => {
    expect(slackDateTextOf({ seconds, format: '{date}' })).toBeNull();
  });
});
