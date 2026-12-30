// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { voiceWordsBook } from './voiceWordsBook';
import {
  MAX_REMOVED_WORDS,
  MAX_SEEN_WORDS,
  MAX_VOICE_WORDS,
  SEEN_WORD_MS,
  USED_WORD_MS,
  addWord,
  learnWord,
  noteCorrections,
  noteUsed,
  removeWord,
  restoreWord,
} from './voiceWordsChanges';

const EMPTY = voiceWordsBook({ raw: null });
const NOW = 1_000_000_000_000;

const letters = (index: number): string =>
  `Acme${String.fromCharCode(97 + Math.floor(index / 26), 97 + (index % 26))}`;

const FULL = Array.from({ length: MAX_VOICE_WORDS }, (_, index) => letters(index)).reduce(
  (book, word, index) => addWord({ word, now: NOW + index })(book),
  EMPTY,
);

describe('voiceWordsChanges', () => {
  it('learns a word at the second correction and forgets that it was seen', () => {
    const once = noteCorrections({ words: ['Harborline'], now: NOW })(EMPTY);
    expect(once.words).toEqual([]);
    expect(once.seen).toEqual([{ word: 'Harborline', at: NOW }]);
    const twice = noteCorrections({ words: ['Harborline'], now: NOW + 1 })(once);
    expect(twice.words).toEqual([{ word: 'Harborline', isLearned: true, usedAt: NOW + 1 }]);
    expect(twice.seen).toEqual([]);
  });

  it('forgets a word seen once after 30 days', () => {
    const once = noteCorrections({ words: ['Harborline'], now: NOW })(EMPTY);
    const later = noteCorrections({ words: ['Harborline'], now: NOW + SEEN_WORD_MS })(once);
    expect(later.words).toEqual([]);
    expect(later.seen).toEqual([{ word: 'Harborline', at: NOW + SEEN_WORD_MS }]);
    expect(noteCorrections({ words: [], now: NOW + SEEN_WORD_MS })(once).seen).toEqual([]);
  });

  it('keeps only the latest words seen once', () => {
    const words = Array.from({ length: MAX_SEEN_WORDS + 1 }, (_, index) => letters(index));
    const { seen } = noteCorrections({ words, now: NOW })(EMPTY);
    expect(seen).toHaveLength(MAX_SEEN_WORDS);
    expect(seen.map(({ word }) => word)).not.toContain(letters(0));
  });

  it('never learns a removed word by itself, only by hand', () => {
    const removed = removeWord({ word: 'Harborline' })(
      learnWord({ word: 'Harborline', now: NOW })(EMPTY),
    );
    const again = noteCorrections({ words: ['harborline'], now: NOW })(
      noteCorrections({ words: ['Harborline'], now: NOW })(removed),
    );
    expect(again).toBe(removed);
    expect(learnWord({ word: 'Harborline', now: NOW })(removed)).toBe(removed);
    const added = addWord({ word: 'Harborline', now: NOW })(removed);
    expect(added.words).toEqual([{ word: 'Harborline', isLearned: false, usedAt: NOW }]);
    expect(added.removed).toEqual([]);
  });

  it('drops the word unused for longest when the list is full, never the new one', () => {
    const used = noteUsed({ words: [letters(0)], now: NOW + USED_WORD_MS })(FULL);
    const { words } = addWord({ word: 'Harborline', now: NOW })(used);
    const kept = words.map(({ word }) => word);
    expect(kept).toHaveLength(MAX_VOICE_WORDS);
    expect(kept[0]).toBe('Harborline');
    expect(kept).toContain(letters(0));
    expect(kept).not.toContain(letters(1));
  });

  it('notes the use of a word at most once a day', () => {
    const book = addWord({ word: 'Harborline', now: NOW })(EMPTY);
    expect(noteUsed({ words: ['harborline'], now: NOW + 1 })(book)).toBe(book);
    expect(
      noteUsed({ words: ['harborline'], now: NOW + USED_WORD_MS })(book).words[0]?.usedAt,
    ).toBe(NOW + USED_WORD_MS);
  });

  it('puts a restored word back in its place', () => {
    const book = ['Acme', 'Harborline', 'Northwind'].reduce(
      (current, word) => addWord({ word, now: NOW })(current),
      EMPTY,
    );
    const entry = { word: 'Harborline', isLearned: false, usedAt: NOW };
    const removed = removeWord({ word: 'Harborline' })(book);
    expect(restoreWord({ entry, at: 1 })(removed)).toEqual(book);
    expect(restoreWord({ entry, at: 1 })(book)).toBe(book);
  });

  it('keeps a limited list of removed words', () => {
    const book = Array.from({ length: MAX_REMOVED_WORDS + 1 }, (_, index) => letters(index)).reduce(
      (current, word) => removeWord({ word })(addWord({ word, now: NOW })(current)),
      EMPTY,
    );
    expect(book.removed).toHaveLength(MAX_REMOVED_WORDS);
  });

  it('reads a broken row as an empty list', () => {
    expect(voiceWordsBook({ raw: 'not json' })).toEqual(EMPTY);
    expect(voiceWordsBook({ raw: '[1]' })).toEqual(EMPTY);
    const raw = JSON.stringify({ words: [1, { word: 'Acme' }], seen: null, removed: [2, 'acme'] });
    expect(voiceWordsBook({ raw })).toEqual({ words: [], seen: [], removed: ['acme'] });
  });
});
