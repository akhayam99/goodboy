import type { VoiceWord, VoiceWordsBook } from './state';

export type VoiceWordsChange = (book: VoiceWordsBook) => VoiceWordsBook;

type WordParams = {
  readonly word: string;
};

type SameParams = WordParams & {
  readonly other: string;
};

type BookWordParams = WordParams & {
  readonly book: VoiceWordsBook;
};

type TimedWordParams = WordParams & {
  readonly now: number;
};

type TimedWordsParams = {
  readonly words: ReadonlyArray<string>;
  readonly now: number;
};

type RestoreParams = {
  readonly entry: VoiceWord;
  readonly at: number;
};

type PutParams = RestoreParams & {
  readonly book: VoiceWordsBook;
};

type OldestParams = {
  readonly words: ReadonlyArray<VoiceWord>;
};

export const MAX_VOICE_WORDS = 200;
export const MAX_SEEN_WORDS = 50;
export const MAX_REMOVED_WORDS = 200;
export const SEEN_WORD_MS = 30 * 24 * 60 * 60 * 1000;
export const USED_WORD_MS = 24 * 60 * 60 * 1000;

const isOneWord = ({ word, other }: SameParams): boolean =>
  word.toLowerCase() === other.toLowerCase();

const oldestOf = ({ words }: OldestParams): VoiceWord | undefined =>
  words.reduce<VoiceWord | undefined>(
    (oldest, entry) => (oldest === undefined || entry.usedAt < oldest.usedAt ? entry : oldest),
    undefined,
  );

const without = ({ book, word }: BookWordParams): VoiceWordsBook => ({
  words: book.words.filter((entry) => !isOneWord({ word, other: entry.word })),
  seen: book.seen.filter((entry) => !isOneWord({ word, other: entry.word })),
  removed: book.removed.filter((other) => !isOneWord({ word, other })),
});

const putWord = ({ book, entry, at }: PutParams): VoiceWordsBook => {
  const rest = without({ book, word: entry.word });
  const oldest = rest.words.length < MAX_VOICE_WORDS ? undefined : oldestOf({ words: rest.words });
  const kept = rest.words.filter((other) => other !== oldest);
  return { ...rest, words: [...kept.slice(0, at), entry, ...kept.slice(at)] };
};

const isRemoved = ({ book, word }: BookWordParams): boolean =>
  book.removed.some((other) => isOneWord({ word, other }));

const isSeen = ({ book, word }: BookWordParams): boolean =>
  book.seen.some((entry) => isOneWord({ word, other: entry.word }));

export const isKnownVoiceWord = ({ book, word }: BookWordParams): boolean =>
  book.words.some((entry) => isOneWord({ word, other: entry.word }));

export const canStillLearn = ({ book, word }: BookWordParams): boolean =>
  !isKnownVoiceWord({ book, word }) && !isRemoved({ book, word });

export const learnWord =
  ({ word, now }: TimedWordParams): VoiceWordsChange =>
  (book) =>
    canStillLearn({ book, word })
      ? putWord({ book, entry: { word, isLearned: true, usedAt: now }, at: 0 })
      : book;

export const pruneSeen =
  ({ now }: Pick<TimedWordParams, 'now'>): VoiceWordsChange =>
  (book) => {
    const live = book.seen.filter((entry) => now - entry.at < SEEN_WORD_MS);
    return live.length === book.seen.length ? book : { ...book, seen: live };
  };

export const noteCorrections =
  ({ words, now }: TimedWordsParams): VoiceWordsChange =>
  (book) =>
    words.reduce<VoiceWordsBook>((current, word) => {
      if (isSeen({ book: current, word })) {
        return learnWord({ word, now })(current);
      }
      return canStillLearn({ book: current, word })
        ? { ...current, seen: [...current.seen, { word, at: now }].slice(-MAX_SEEN_WORDS) }
        : current;
    }, pruneSeen({ now })(book));

export const addWord =
  ({ word, now }: TimedWordParams): VoiceWordsChange =>
  (book) =>
    isKnownVoiceWord({ book, word })
      ? book
      : putWord({ book, entry: { word, isLearned: false, usedAt: now }, at: 0 });

export const removeWord =
  ({ word }: WordParams): VoiceWordsChange =>
  (book) => {
    if (!isKnownVoiceWord({ book, word })) {
      return book;
    }
    const rest = without({ book, word });
    return { ...rest, removed: [...rest.removed, word.toLowerCase()].slice(-MAX_REMOVED_WORDS) };
  };

export const restoreWord =
  ({ entry, at }: RestoreParams): VoiceWordsChange =>
  (book) =>
    isKnownVoiceWord({ book, word: entry.word }) ? book : putWord({ book, entry, at });

export const noteUsed =
  ({ words, now }: TimedWordsParams): VoiceWordsChange =>
  (book) => {
    const used = book.words.map((entry) =>
      now - entry.usedAt >= USED_WORD_MS &&
      words.some((word) => isOneWord({ word, other: entry.word }))
        ? { ...entry, usedAt: now }
        : entry,
    );
    return used.some((entry, index) => entry !== book.words[index])
      ? { ...book, words: used }
      : book;
  };
