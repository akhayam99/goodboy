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

describe('appSentenceOf', () => {
  it('names the action in the language asked for', () => {
    expect(appSentenceOf({ pending: confirmOf('Merge'), language: 'it' })).toBe(
      'Confermi il merge?',
    );
    expect(appSentenceOf({ pending: confirmOf('Delete all'), language: 'de' })).toBe(
      'Soll ich das löschen?',
    );
    expect(appSentenceOf({ pending: QUESTION, language: 'es' })).toBe('¿A cuál te refieres?');
    expect(appSentenceOf({ pending: QUESTION, language: 'fr' })).toBe(
      'Tu parles de quoi exactement ?',
    );
  });

  it.each(['Lend', 'constructor', ''])('asks a plain yes for the verb "%s"', (verb) => {
    expect(appSentenceOf({ pending: confirmOf(verb), language: 'en' })).toBe('Do you confirm?');
  });

  it('has nothing to say in a language outside the table', () => {
    expect(appSentenceOf({ pending: QUESTION, language: 'pt' })).toBeNull();
    expect(appSentenceOf({ pending: QUESTION, language: null })).toBeNull();
  });

  it('holds the same sentences in every language, and each can be read aloud whole', () => {
    const verbs = Object.keys(APP_SENTENCES.en.verbs);
    for (const sentences of Object.values(APP_SENTENCES)) {
      expect(Object.keys(sentences.verbs)).toEqual(verbs);
      const all = [sentences.question, sentences.confirm, ...Object.values(sentences.verbs)];
      expect(all.map((markdown) => spokenReplyOf({ markdown }))).toEqual(all);
    }
  });
});
