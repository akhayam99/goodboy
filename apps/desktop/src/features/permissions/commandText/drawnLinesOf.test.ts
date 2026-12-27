// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { DrawnLine } from './commandLine';
import { drawnLinesOf } from './drawnLinesOf';

type LinesParams = {
  readonly lines: ReadonlyArray<DrawnLine>;
};

const rawOf = ({ lines }: LinesParams): string =>
  lines
    .map(
      (line, index) =>
        `${index === 0 || line.isWrapped ? '' : '\n'}${line.parts.map((part) => part.text).join('')}`,
    )
    .join('');

const marksOf = ({ lines }: LinesParams): ReadonlyArray<string> =>
  lines.flatMap((line) => line.parts.flatMap((part) => (part.kind === 'mark' ? [part.label] : [])));

const COMMANDS: ReadonlyArray<readonly [string, string]> = [
  ['one line', 'pnpm test --filter ledger-core'],
  ['spaces around it', '  pnpm test  \n\n  git push  '],
  ['a long line', `echo ${'amount_cents '.repeat(100)}`],
  ['a long word', `curl https://prices.cascadia.dev/${'x'.repeat(500)}`],
  ['hidden characters', `sh /tmp/\u202einstall.sh\u200b\t&& ls${' '.repeat(140)}&& rm -rf .\r\n`],
  ['wide letters', `git commit -m "${'支払い確認 '.repeat(30)}👩‍🔧"`],
];

describe('drawnLinesOf', () => {
  it.each(COMMANDS)('loses and adds nothing: %s', (_name, text) => {
    for (const columns of [1, 7, 40, 80]) {
      expect(rawOf({ lines: drawnLinesOf({ text, columns }) })).toBe(text);
    }
  });

  it('counts the lines as drawn, and marks the wrapped ones', () => {
    const lines = drawnLinesOf({ text: `pnpm test\n${'a'.repeat(25)}`, columns: 10 });
    expect(lines.map((line) => line.isWrapped)).toEqual([false, false, true, true]);
  });

  it('breaks after a space, and inside a word only when the word is longer than the line', () => {
    const lines = drawnLinesOf({ text: 'git push origin', columns: 10 });
    expect(lines.map((line) => line.parts.map((part) => part.text).join(''))).toEqual([
      'git push ',
      'origin',
    ]);
  });

  it.each([
    ['tab', 'a\tb', 'Tab'],
    ['carriage return', 'a\rb', 'U+000D'],
    ['escape', 'a\u001b[2Kb', 'U+001B'],
    ['zero width space', 'a\u200bb', 'U+200B'],
    ['zero width joiner', 'a\u200db', 'U+200D'],
    ['right to left override', 'a\u202eb', 'U+202E'],
    ['isolate', 'a\u2066b', 'U+2066'],
    ['no break space', 'a\u00a0b', 'U+00A0'],
    ['hangul filler', 'a\u3164b', 'U+3164'],
    ['tag letter', 'a\u{e0041}b', 'U+E0041'],
    ['line separator', 'a\u2028b', 'U+2028'],
    ['long run of spaces', `a${' '.repeat(140)}b`, '140 spaces'],
  ])('marks a %s', (_name, text, label) => {
    expect(marksOf({ lines: drawnLinesOf({ text, columns: 80 }) })).toEqual([label]);
  });

  it('leaves plain text and short runs of spaces unmarked', () => {
    const text = `if [ "$a" >= 1 ]; then${' '.repeat(23)}echo "caffè" != ok; fi`;
    expect(marksOf({ lines: drawnLinesOf({ text, columns: 200 }) })).toEqual([]);
  });
});
