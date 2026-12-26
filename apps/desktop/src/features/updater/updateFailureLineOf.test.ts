import { describe, expect, it } from 'vitest';
import { updateFailureLineOf } from './updateFailureLineOf';

describe('updateFailureLineOf', () => {
  it.each([
    [
      '`Download request failed with status: 403 Forbidden`',
      'GitHub refused the download for now. Retry in a few minutes.',
    ],
    [
      '`Download request failed with status: 502 Bad Gateway`',
      'GitHub answered with an error (502). Retry in a few minutes.',
    ],
    ['The download was cut off.', 'The download was cut off.'],
  ])('says %s in plain words', (message, line) => {
    expect(updateFailureLineOf({ message })).toBe(line);
  });
});
