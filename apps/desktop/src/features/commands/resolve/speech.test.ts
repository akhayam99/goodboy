import { describe, expect, it } from 'vitest';
import { deixisOf } from './deixisOf';
import { entryScoreOf } from './entryScoreOf';
import type { IndexEntry } from './indexEntry';
import { numberOfWords } from './numberOfWords';
import { ordinalOf } from './ordinalOf';
import { phoneticKeyOf } from './phoneticKeyOf';
import { spokenQueryOf } from './spokenQueryOf';
import { wordsOf } from './wordsOf';

const entryOf = (label: string, secondary: ReadonlyArray<string> = []): IndexEntry => ({
  value: label,
  label,
  secondary,
  detail: null,
  sessionId: null,
  projectId: null,
  activityAt: 0,
});

const scoreOf = (spoken: string, entry: IndexEntry): number =>
  entryScoreOf({ query: spokenQueryOf({ text: spoken }), entry });

describe('words', () => {
  it('splits names, accents and camel case into folded words', () => {
    expect(wordsOf({ text: 'payments-api#318' })).toEqual(['payments', 'api', '318']);
    expect(wordsOf({ text: 'exportTotals Più' })).toEqual(['export', 'totals', 'piu']);
  });

  it('gives split and joined spellings the same sound', () => {
    expect(phoneticKeyOf({ word: 'legger' })).toBe(phoneticKeyOf({ word: 'ledger' }));
    expect(phoneticKeyOf({ word: 'notifi' })).toBe(phoneticKeyOf({ word: 'notify' }));
  });
});

describe('numbers said aloud', () => {
  it.each([
    ['318', 318],
    ['#318', 318],
    ['three hundred eighteen', 318],
    ['three hundred and eighteen', 318],
    ['trecentodiciotto', 318],
    ['trecento diciotto', 318],
    ['trescientos dieciocho', 318],
    ['trois cent dix-huit', 318],
    ['dreihundertachtzehn', 318],
    ['tre', 3],
    ['three', 3],
    ['ventuno', 21],
    ['einundzwanzig', 21],
    ['quatre-vingt-dix-huit', 98],
    ['cinq', 5],
  ])('reads %s as %i', (text, expected) => {
    expect(numberOfWords({ text })).toBe(expected);
  });

  it('refuses words that are not a number', () => {
    expect(numberOfWords({ text: 'webhooks' })).toBeNull();
    expect(numberOfWords({ text: '' })).toBeNull();
  });
});

describe('ordinals', () => {
  it.each([
    ['la prima', 1],
    ['the second one', 2],
    ['1', 1],
    ['2', 2],
    ['la terza', 3],
    ['el segundo', 2],
    ['die dritte', 3],
    ['one', 1],
    ['numero due', 2],
  ])('reads %s as %i', (spoken, expected) => {
    expect(ordinalOf({ spoken })).toBe(expected);
  });

  it('refuses anything else', () => {
    expect(ordinalOf({ spoken: 'webhooks' })).toBeNull();
    expect(ordinalOf({ spoken: 'the first webhook' })).toBeNull();
    expect(ordinalOf({ spoken: '7' })).toBeNull();
  });
});

describe('deixis', () => {
  it.each([
    ['this', 'screen'],
    ['questa', 'screen'],
    ['la sessione', 'screen'],
    ['current', 'screen'],
    ['qui', 'screen'],
    ['that', 'outcome'],
    ['it', 'outcome'],
    ['quella', 'outcome'],
    ['that PR', 'outcome'],
    ['quella card', 'outcome'],
    ['la sua PR', 'outcome'],
    ['its pull request', 'outcome'],
    ['this session', 'screen'],
  ])('reads %s as %s', (spoken, expected) => {
    expect(deixisOf({ spoken })).toBe(expected);
  });

  it('leaves real names alone', () => {
    expect(deixisOf({ spoken: 'rounding drift' })).toBeNull();
    expect(deixisOf({ spoken: 'webhook di payments' })).toBeNull();
    expect(deixisOf({ spoken: 'the reviewer agent' })).toBeNull();
  });
});

describe('matching a misheard name', () => {
  const ledger = entryOf('ledger-core');
  const notify = entryOf('notify-relay');

  it.each(['legger core', 'ledgercore', 'ledger core', 'Ledger Core', 'leggercore'])(
    'matches ledger-core from "%s"',
    (spoken) => {
      expect(scoreOf(spoken, ledger)).toBeGreaterThanOrEqual(0.8);
      expect(scoreOf(spoken, notify)).toBeLessThan(0.6);
    },
  );

  it.each(['notifi relay', 'notify relay', 'notifyrelay'])(
    'matches notify-relay from "%s"',
    (spoken) => {
      expect(scoreOf(spoken, notify)).toBeGreaterThanOrEqual(0.8);
      expect(scoreOf(spoken, ledger)).toBeLessThan(0.6);
    },
  );

  it('keeps unrelated words apart', () => {
    expect(scoreOf('calendar', ledger)).toBeLessThan(0.6);
    expect(scoreOf('core', entryOf('car wash'))).toBeLessThan(0.6);
  });

  it('survives a plural and a missing project word', () => {
    const session = entryOf('Retry webhooks without double credit', ['payments-api']);
    expect(scoreOf('webhook', session)).toBe(1);
    expect(scoreOf('webhook payments', session)).toBeGreaterThan(0.9);
    expect(scoreOf('webhook signatures', session)).toBeLessThan(0.6);
  });
});
