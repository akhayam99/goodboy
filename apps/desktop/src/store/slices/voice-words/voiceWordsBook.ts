import { parseJsonOrNull } from '../../../shared/utils/parseJsonOrNull';
import type { SeenVoiceWord, VoiceWord, VoiceWordsBook } from './state';

type Params = {
  readonly raw: string | null;
};

type FieldParams = {
  readonly value: unknown;
  readonly name: string;
};

type EntryParams = {
  readonly entry: unknown;
};

const savedField = ({ value, name }: FieldParams): unknown =>
  typeof value === 'object' && value !== null ? Reflect.get(value, name) : undefined;

const savedList = ({ value, name }: FieldParams): ReadonlyArray<unknown> => {
  const list = savedField({ value, name });
  return Array.isArray(list) ? list : [];
};

const savedText = ({ value, name }: FieldParams): string => {
  const text = savedField({ value, name });
  return typeof text === 'string' ? text : '';
};

const savedTime = ({ value, name }: FieldParams): number | null => {
  const time = savedField({ value, name });
  return typeof time === 'number' && Number.isFinite(time) ? time : null;
};

const savedWord = ({ entry }: EntryParams): ReadonlyArray<VoiceWord> => {
  const word = savedText({ value: entry, name: 'word' });
  const usedAt = savedTime({ value: entry, name: 'usedAt' });
  const isLearned = savedField({ value: entry, name: 'isLearned' }) === true;
  return word === '' || usedAt === null ? [] : [{ word, isLearned, usedAt }];
};

const savedSeen = ({ entry }: EntryParams): ReadonlyArray<SeenVoiceWord> => {
  const word = savedText({ value: entry, name: 'word' });
  const at = savedTime({ value: entry, name: 'at' });
  return word === '' || at === null ? [] : [{ word, at }];
};

export const voiceWordsBook = ({ raw }: Params): VoiceWordsBook => {
  const value = raw === null ? null : parseJsonOrNull({ raw });
  return {
    words: savedList({ value, name: 'words' }).flatMap((entry) => savedWord({ entry })),
    seen: savedList({ value, name: 'seen' }).flatMap((entry) => savedSeen({ entry })),
    removed: savedList({ value, name: 'removed' }).filter(
      (word): word is string => typeof word === 'string' && word !== '',
    ),
  };
};
