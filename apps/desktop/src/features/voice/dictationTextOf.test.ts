import { describe, expect, it } from 'vitest';
import { dictationTextOf } from './dictationTextOf';

type Case = {
  readonly said: string;
  readonly written: string;
  readonly hasTextBefore?: boolean;
};

const MARKS: ReadonlyArray<Case> = [
  { said: 'apri il diff punto e a capo grazie', written: 'apri il diff.\ngrazie' },
  { said: 'apri il diff punto e virgola poi chiudi', written: 'apri il diff; poi chiudi' },
  { said: 'Apri il diff, virgola, poi chiudi', written: 'Apri il diff, poi chiudi' },
  { said: 'Apri il diff. Punto.', written: 'Apri il diff.' },
  { said: 'log in period', written: 'log in.' },
  { said: 'virgola poi chiudi', written: ', poi chiudi', hasTextBefore: true },
  { said: 'A capo', written: '\n', hasTextBefore: true },
];

const WORDS: ReadonlyArray<Case> = [
  { said: 'siamo arrivati al punto', written: 'siamo arrivati al punto' },
  { said: 'questo è un buon punto', written: 'questo è un buon punto' },
  { said: 'controlla ogni virgola', written: 'controlla ogni virgola' },
  { said: 'manca la virgola', written: 'manca la virgola' },
  { said: 'extend the trial period', written: 'extend the trial period' },
  { said: 'add a new line', written: 'add a new line' },
  { said: 'it needs another comma', written: 'it needs another comma' },
  { said: 'punto', written: 'punto' },
  { said: 'So far the export works.', written: 'So far the export works.' },
  { said: 'so many retries', written: 'so many retries' },
  { said: 'So.', written: 'So.' },
  { said: 'Cioè.', written: 'Cioè.' },
  { said: 'So, open the diff.', written: 'Open the diff.' },
];

const textOf = ({ said, hasTextBefore = false }: Case): string =>
  dictationTextOf({ text: said, hasTextBefore }).text;

describe('spoken punctuation', () => {
  it.each(MARKS.map((entry) => [entry.said, entry] as const))(
    'writes the mark of "%s"',
    (_said, entry) => {
      expect(textOf(entry)).toBe(entry.written);
    },
  );

  it.each(WORDS.map((entry) => [entry.said, entry] as const))(
    'keeps the word of "%s"',
    (_said, entry) => {
      expect(textOf(entry)).toBe(entry.written);
    },
  );

  it('knows a full stop that was said from one the model added', () => {
    expect(dictationTextOf({ text: 'apri il diff punto' }).isEndSaid).toBe(true);
    expect(dictationTextOf({ text: 'apri il diff.' }).isEndSaid).toBe(false);
  });
});
