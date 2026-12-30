import { describe, expect, it } from 'vitest';
import { joinDictation } from './joinDictation';

type Case = {
  readonly why: string;
  readonly before: string;
  readonly text: string;
  readonly after: string;
  readonly whole: string;
  readonly isEndSaid?: boolean;
  readonly isOneLine?: boolean;
  readonly room?: number;
};

const CASES: ReadonlyArray<Case> = [
  {
    why: 'starts an empty field as it was heard',
    before: '',
    text: 'Apri il diff.',
    after: '',
    whole: 'Apri il diff.',
  },
  {
    why: 'starts a new sentence after a full stop',
    before: 'Build is green.',
    text: 'Apri il diff.',
    after: '',
    whole: 'Build is green. Apri il diff.',
  },
  {
    why: 'goes on in lower case in the middle of a sentence',
    before: 'Controlla ledger-core e',
    text: 'Apri il diff.',
    after: '',
    whole: 'Controlla ledger-core e apri il diff.',
  },
  {
    why: 'keeps a name of the workspace in the middle of a sentence',
    before: 'Scrivi a',
    text: 'Harborline domani.',
    after: '',
    whole: 'Scrivi a Harborline domani.',
  },
  {
    why: 'keeps a name the field already has',
    before: 'Ask Cascadia first, then',
    text: 'Cascadia again',
    after: '',
    whole: 'Ask Cascadia first, then Cascadia again',
  },
  {
    why: 'keeps a name nobody has written yet',
    before: 'ask',
    text: 'Dana about the export',
    after: '',
    whole: 'ask Dana about the export',
  },
  {
    why: 'keeps a name nobody has written yet, in Italian',
    before: 'Chiedi a',
    text: 'Marta se ha visto il diff',
    after: '',
    whole: 'Chiedi a Marta se ha visto il diff',
  },
  {
    why: 'keeps the day of the week',
    before: 'see you',
    text: 'Monday morning',
    after: '',
    whole: 'see you Monday morning',
  },
  {
    why: 'keeps a name with an apostrophe and lowers a cut article',
    before: 'open',
    text: "Dana's branch",
    after: '',
    whole: "open Dana's branch",
  },
  {
    why: 'goes on in lower case after a cut article',
    before: 'controlla',
    text: "L'ordine di ieri",
    after: '',
    whole: "controlla l'ordine di ieri",
  },
  {
    why: 'keeps the English I',
    before: 'the merge and',
    text: "I'll wait",
    after: '',
    whole: "the merge and I'll wait",
  },
  {
    why: 'keeps an acronym',
    before: 'open the',
    text: 'PR of Northwind',
    after: '',
    whole: 'open the PR of Northwind',
  },
  {
    why: 'puts no space before a comma and drops the full stop nobody said',
    before: 'Apri',
    text: 'Il diff.',
    after: ', poi chiudi',
    whole: 'Apri il diff, poi chiudi',
  },
  {
    why: 'drops the full stop nobody said when the sentence goes on',
    before: 'Apri ',
    text: 'Il diff.',
    after: ' e chiudi',
    whole: 'Apri il diff e chiudi',
  },
  {
    why: 'keeps a full stop that was said',
    before: 'Apri ',
    text: 'il diff.',
    after: ' e chiudi',
    isEndSaid: true,
    whole: 'Apri il diff. e chiudi',
  },
  {
    why: 'puts no space after an opening bracket or before the closing one',
    before: 'Il deploy (',
    text: 'Quello di ieri.',
    after: ') è fallito',
    whole: 'Il deploy (quello di ieri) è fallito',
  },
  {
    why: 'puts no space inside quotes',
    before: 'Il titolo è "',
    text: 'Nuovo flusso',
    after: '"',
    whole: 'Il titolo è "nuovo flusso"',
  },
  {
    why: 'puts a space after closed quotes',
    before: 'Il titolo "Flusso"',
    text: 'Va bene',
    after: '',
    whole: 'Il titolo "Flusso" va bene',
  },
  {
    why: 'starts a line with no space and with the case it was heard in',
    before: 'Prima riga\n',
    text: 'Seconda riga',
    after: '',
    whole: 'Prima riga\nSeconda riga',
  },
  {
    why: 'puts no space after an apostrophe',
    before: "Apri l'",
    text: 'Agente di notify-relay',
    after: '',
    whole: "Apri l'agente di notify-relay",
  },
  {
    why: 'puts a said comma against the word before it',
    before: 'Apri il diff',
    text: ', poi chiudi',
    after: '',
    whole: 'Apri il diff, poi chiudi',
  },
  {
    why: 'drops a comma the model left at the end',
    before: '',
    text: "Manca una variabile d'ambiente,",
    after: '',
    whole: "Manca una variabile d'ambiente",
  },
  {
    why: 'turns a new line into a space in a one line field and leaves a phrase with no full stop',
    before: '',
    text: 'payments-api\npoi ledger-core.',
    after: '',
    isOneLine: true,
    whole: 'payments-api poi ledger-core',
  },
  {
    why: 'keeps the full stop of two sentences in a one line field',
    before: '',
    text: 'Build is green. Ship it.',
    after: '',
    isOneLine: true,
    whole: 'Build is green. Ship it.',
  },
  {
    why: 'keeps three dots',
    before: '',
    text: 'Aspetta...',
    after: '',
    isOneLine: true,
    whole: 'Aspetta...',
  },
  {
    why: 'stops at the last word that fits',
    before: '',
    text: 'Review the export of Northwind',
    after: '',
    room: 22,
    whole: 'Review the export of',
  },
  {
    why: 'writes nothing in a full field',
    before: 'Northwind',
    text: 'export',
    after: '',
    room: 0,
    whole: 'Northwind',
  },
];

describe('spoken text next to written text', () => {
  it.each(CASES.map((entry) => [entry.why, entry] as const))('%s', (_why, entry) => {
    const written = joinDictation({
      before: entry.before,
      after: entry.after,
      text: entry.text,
      isEndSaid: entry.isEndSaid ?? false,
      isHeardFromStart: true,
      isOneLine: entry.isOneLine ?? false,
      room: entry.room ?? Number.POSITIVE_INFINITY,
      names: ['Harborline', 'ledger-core'],
    });
    expect(`${entry.before}${written}${entry.after}`).toBe(entry.whole);
  });
});
