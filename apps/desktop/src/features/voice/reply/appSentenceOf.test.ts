import { describe, expect, it } from 'vitest';
import type { PendingStep } from '../../commands/plan';
import { appSentenceOf } from './appSentenceOf';
import { APP_SENTENCES } from './appSentences';
import { spokenReplyOf } from './spokenReplyOf';

const confirmOf = (verb: string): PendingStep => ({
  kind: 'confirm',
  text: 'Merge feature/ledger into main?',
  verb,
});

const QUESTION: PendingStep = {
  kind: 'clarify',
  question: 'Which session?',
  argName: 'session',
  candidates: [],
};

const prOf = (number: number) => ({ pullRequest: { repo: 'harborline/payments-api', number } });

const twoMerges: PendingStep = {
  kind: 'confirm',
  text: 'Merge payments-api#318',
  verb: 'Merge',
  covers: [{ index: 1, text: 'Merge ledger-core#57', args: prOf(57), seen: null }],
};

describe('appSentenceOf', () => {
  it('names the action in the language asked for', () => {
    expect(appSentenceOf({ pending: confirmOf('Send'), args: null, language: 'it' })).toBe(
      'Lo mando?',
    );
    expect(appSentenceOf({ pending: confirmOf('Delete all'), args: null, language: 'de' })).toBe(
      'Soll ich das löschen?',
    );
    expect(appSentenceOf({ pending: QUESTION, args: null, language: 'es' })).toBe('¿Cuál?');
    expect(appSentenceOf({ pending: QUESTION, args: null, language: 'fr' })).toBe('Lequel ?');
  });

  it('says the number of the pull request it would merge', () => {
    expect(appSentenceOf({ pending: confirmOf('Merge'), args: prOf(318), language: 'it' })).toBe(
      'Unisco la 318?',
    );
    expect(appSentenceOf({ pending: twoMerges, args: prOf(318), language: 'it' })).toBe(
      'Unisco la 318 e la 57?',
    );
    expect(appSentenceOf({ pending: twoMerges, args: prOf(318), language: 'en' })).toBe(
      'Merge 318 and 57?',
    );
    expect(appSentenceOf({ pending: confirmOf('Merge'), args: null, language: 'it' })).toBe(
      'Faccio il merge?',
    );
  });

  it('never says it merges now when it only turns on the merge for later', () => {
    expect(
      appSentenceOf({
        pending: confirmOf('Merge when checks pass'),
        args: prOf(318),
        language: 'it',
      }),
    ).toBe('Procedo?');
  });

  it('asks once for two acts it cannot number', () => {
    const covers = [{ index: 1, text: 'Push ledger-core', args: {}, seen: null }];
    const pending: PendingStep = {
      kind: 'confirm',
      text: 'Push payments-api',
      verb: 'Push',
      covers,
    };
    expect(appSentenceOf({ pending, args: {}, language: 'it' })).toBe('Procedo con tutte e due?');
  });

  it.each(['Lend', 'constructor', ''])('asks a plain yes for the verb "%s"', (verb) => {
    expect(appSentenceOf({ pending: confirmOf(verb), args: null, language: 'en' })).toBe(
      'Go ahead?',
    );
  });

  it('has nothing to say in a language outside the table', () => {
    expect(appSentenceOf({ pending: QUESTION, args: null, language: 'pt' })).toBeNull();
    expect(appSentenceOf({ pending: QUESTION, args: null, language: null })).toBeNull();
  });

  it('holds the same sentences in every language, and each can be read aloud whole', () => {
    const verbs = Object.keys(APP_SENTENCES.en.verbs);
    for (const [language, sentences] of Object.entries(APP_SENTENCES)) {
      expect(Object.keys(sentences.verbs)).toEqual(verbs);
      const all = [
        sentences.question,
        sentences.confirm,
        sentences.both,
        sentences.all,
        appSentenceOf({ pending: twoMerges, args: prOf(318), language }) ?? '',
        ...Object.values(sentences.verbs),
      ];
      expect(all.map((markdown) => spokenReplyOf({ markdown }))).toEqual(all);
    }
  });
});
