import { readFileSync } from 'fs';
import { join } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanedPlace } from '../../shared/platform/cleanedPlace';
import { computerWord } from '../../shared/platform/computerWord';
import { filesPlace } from '../../shared/platform/filesPlace';
import { keyStoreWord } from '../../shared/platform/keyStoreWord';
import { productTexts } from './testing/productTexts';

const AGENTS = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  linux: 'Mozilla/5.0 (X11; Linux x86_64)',
} as const;

const HELPERS = [
  ['computerWord().toLowerCase()', () => computerWord().toLowerCase()],
  ['computerWord()', () => computerWord()],
  ['filesPlace()', () => filesPlace()],
  ["keyStoreWord({ article: 'your' })", () => keyStoreWord({ article: 'your' })],
  ["keyStoreWord({ article: 'the' })", () => keyStoreWord({ article: 'the' })],
  ["cleanedPlace({ at: 'start' })", () => cleanedPlace({ at: 'start' })],
  ["cleanedPlace({ at: 'middle' })", () => cleanedPlace({ at: 'middle' })],
] as const;

const sentencesOf0701 = (): ReadonlyArray<string> =>
  readFileSync(join(__dirname, '__snapshots__/mac-and-linux/mac-words.txt'), 'utf8')
    .split('\n')
    .filter((line) => line !== '');

type DoorsParams = {
  readonly system: keyof typeof AGENTS;
};

const doorsOf0701 = ({ system }: DoorsParams): string =>
  readFileSync(join(__dirname, `__snapshots__/mac-and-linux/doors-${system}.txt`), 'utf8');

const sourceAsRead = (): string =>
  HELPERS.reduce(
    (text, [call, say]) =>
      text.replaceAll(`\${${call}}`, () => say()).replaceAll(`{${call}}`, () => say()),
    productTexts()
      .map(({ text }) => text)
      .join('\n'),
  )
    .replaceAll("\\'", "'")
    .replace(/\s+/g, ' ');

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the sentences of 0.70.1 on a Mac and on Linux', () => {
  it.each(['mac', 'linux'] as const)('keeps every sentence that names the Mac on %s', (system) => {
    vi.spyOn(globalThis.navigator, 'userAgent', 'get').mockReturnValue(AGENTS[system]);
    const source = `${sourceAsRead()} ${doorsOf0701({ system })}`;

    expect(sentencesOf0701().length).toBeGreaterThan(100);
    expect(sentencesOf0701().filter((sentence) => !source.includes(sentence))).toEqual([]);
  });
});
