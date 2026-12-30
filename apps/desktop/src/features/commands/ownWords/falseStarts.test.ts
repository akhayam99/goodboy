import { describe, expect, it } from 'vitest';
import { ownWordsOf } from './ownWordsOf';

const ONLY = { ordinal: 0, count: 1, isLast: true };

const sentOf = (said: string, text = 'Rename the branch to something clearer'): string | null =>
  ownWordsOf({ text, said, ...ONLY })?.words ?? null;

const DROPPED: ReadonlyArray<readonly [string, string]> = [
  [
    'Can you rename the... can you ask the lead to rename the branch name with a proper one?',
    'rename the branch name with a proper one?',
  ],
  ['Can you rename the\u2026 can you ask the Lead to rename the branch?', 'rename the branch?'],
  [
    'puoi rinominare il... puoi chiedere al Lead di rinominare il branch con un nome sensato?',
    'rinominare il branch con un nome sensato?',
  ],
  ['rinomina la\u2026 chiedi al Lead di rinominare la branch', 'rinominare la branch'],
  ['rename the - ask the Lead to rename the branch', 'rename the branch'],
  [
    'the padding is \u2014 ask the Lead to fix the padding, it is too small',
    'fix the padding, it is too small',
  ],
  ['rename the branch, no, ask the Lead to run the tests', 'run the tests'],
  ['rinomina la branch, anzi, chiedi al Lead di lanciare i test', 'lanciare i test'],
  ['rename the branch, I mean, ask the Lead to rename the session', 'rename the session'],
  ['apri il file, volevo dire, chiedi al Lead di aprire la pull request', 'aprire la pull request'],
  ['rinomina il, scusa, chiedi al Lead di rinominare il branch', 'rinominare il branch'],
  ['can you rename the can you ask the Lead to rename the branch name', 'rename the branch name'],
  ['ask the Lead to, ask the Lead to run the tests', 'run the tests'],
  [
    'chiedi al Lead di rinominare la... chiedi al Lead di rinominare la branch',
    'rinominare la branch',
  ],
  ['ask the Lead, no, ask the reviewer to check the export', 'check the export'],
  ['rename the, uh, can you ask the Lead to rename the branch', 'rename the branch'],
  ['no, ask the Lead to run the tests', 'run the tests'],
  ['Ehm, Fido, chiedi al Lead di di lanciare i test', 'lanciare i test'],
  [
    'chiedi al Lead di sistemare la la branch, ehm, dei pagamenti',
    'sistemare la branch dei pagamenti',
  ],
  ['tell the Lead to fix the the export, uh, today', 'fix the export today'],
];

const KEPT: ReadonlyArray<string> = [
  'rename the branch and ask the lead to run the tests',
  'rinomina la branch e chiedi al Lead di lanciare i test',
  'rename the branch... ask the Lead to run the tests',
  'rename the branch and... ask the Lead to run the tests',
  'rinomina la branch\u2026 poi chiedi al Lead di lanciare i test',
  'the export is wrong on empty days... tell the Lead to fix it',
  "l'export \u00e8 rotto\u2026 di' al Lead di sistemarlo",
  'fix the tests and the... ask the Lead to rename the branch',
  'the build is red. no, ask the Lead to run the tests',
  'the tests are red, sorry, ask the Lead to run the build',
  'i test sono rossi, scusa, chiedi al Lead di lanciare la build',
  'there is no test for the export, ask the Lead to add one',
  'non rinominare la branch... chiedi al Lead di lanciare i test',
  'if the tests are green, no, if they are red ask the Lead to stop',
  'turn the light theme on... ask the Lead to check the colours',
  'rename the branch - ask the Lead to run the tests',
  'the export, the one of Northwind, ask the Lead to check the totals',
  'can you rename the branch, can you ask the Lead to run the tests',
  'very very slow, log in in the app on on Friday',
  'set the gap to 12 mm um die Tests zu retten',
];

describe('a false start before the message', () => {
  it.each(DROPPED)('is left out of: %s', (said, words) => {
    expect(sentOf(said)).toBe(words);
  });

  it.each(KEPT)('is never guessed in: %s', (said) => {
    expect(sentOf(said)).toBe(said);
  });

  it('is left out of a goal too', () => {
    expect(
      sentOf(
        'can you start the... start a session on payments-api to fix the retries',
        'Fix the retries',
      ),
    ).toBe('fix the retries');
  });

  it('counts as the opening, so the words are the ones that were said', () => {
    expect(
      ownWordsOf({
        text: 'rename the branch',
        said: 'Can you rename the... can you ask the lead to rename the branch',
        ...ONLY,
      }),
    ).toMatchObject({ words: 'rename the branch', isCopied: true, isCut: false });
  });

  it('is left out of the first of two messages', () => {
    const said =
      'rename the... ask the Lead to rename the branch and ask the reviewer to check the export';
    const partOf = (ordinal: number) =>
      ownWordsOf({ text: 'Rename it', said, ordinal, count: 2, isLast: ordinal === 1 })?.words;

    expect([partOf(0), partOf(1)]).toEqual(['rename the branch', 'check the export']);
  });

  it('keeps an earlier message when only the one after it was corrected', () => {
    const said =
      'ask the Lead to run the tests and ask the reviewer to check the, no, ask the implementer to check the export';
    const partOf = (ordinal: number) =>
      ownWordsOf({ text: 'Check it', said, ordinal, count: 2, isLast: ordinal === 1 })?.words;

    expect([partOf(0), partOf(1)]).toEqual(['run the tests', 'check the export']);
  });

  it('keeps both halves of a message that says the address twice', () => {
    expect(
      sentOf('ask the Lead to run the tests and ask the Lead to run the tests on staging'),
    ).toBe('run the tests and ask the Lead to run the tests on staging');
  });

  it('keeps a no that is the answer to the Lead', () => {
    const said = 'tell the Lead no, ask the reviewer to check the export';

    expect(ownWordsOf({ text: 'no', said, ordinal: 0, count: 2, isLast: false })?.words).toBe('no');
  });
});
