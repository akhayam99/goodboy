// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { tailReadOf } from './tailReadOf';
import { UNTRUSTED_CAPS } from './untrustedCaps';

type LinesParams = {
  readonly line: string;
};

const LIMIT = UNTRUSTED_CAPS.linesChars;
const LINES = 60;

const textOf = ({ line }: LinesParams): string =>
  Array.from({ length: LINES }, (_, index) => `${line} ${index}`).join('\n');

const read = ({ line }: LinesParams) => tailReadOf({ text: textOf({ line }), lineCount: LINES });

describe('the end of a long text', () => {
  it.each([
    ['plain words', 'the retry posted a second credit, and the ledger kept both'],
    ['backslashes', '\\'.repeat(120)],
    ['quotes', '"credit": "posted", "id": "evt_1"'],
    ['emoji', '\u{1F600}'.repeat(60)],
  ])('keeps the longest end that fits, with %s', (_name, line) => {
    const { text, isTruncated } = read({ line });
    const whole = textOf({ line });
    const written = JSON.stringify(text).length;

    expect(isTruncated).toBe(true);
    expect(whole.endsWith(text)).toBe(true);
    expect(text.endsWith(' 59')).toBe(true);
    expect(written).toBeLessThanOrEqual(LIMIT);
    expect(written).toBeGreaterThan(LIMIT - 3);
  });

  it('leaves a text that fits as it is', () => {
    expect(tailReadOf({ text: 'one\\two\nthree', lineCount: LINES })).toEqual({
      text: 'one\\two\nthree',
      lineCount: 2,
      isTruncated: false,
    });
  });
});
