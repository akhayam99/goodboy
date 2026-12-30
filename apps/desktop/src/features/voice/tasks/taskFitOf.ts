import { wordsOf } from '../../commands/resolve/wordsOf';
import type { InboxRecord } from '../../inbox/types';
import { isStemIn } from './isStemIn';
import { recordBodyOf } from './recordBodyOf';
import type { TaskPhrase } from './types';

type Params = {
  readonly record: InboxRecord;
  readonly phrases: ReadonlyArray<TaskPhrase>;
};

type PhraseParams = {
  readonly phrase: TaskPhrase;
  readonly words: ReadonlyArray<string>;
};

type WordsParams = Pick<PhraseParams, 'words'>;

type TaskFit = {
  readonly place: 'title' | 'text' | null;
  readonly heldWords: number;
};

const MAX_BODY = 4000;
const SHORTEST_JOINED = 6;

const heldOf = ({ phrase, words }: PhraseParams): number => {
  const isJoined =
    phrase.joined.length >= SHORTEST_JOINED && words.some((word) => word.includes(phrase.joined));
  return isJoined
    ? phrase.stems.length
    : phrase.stems.filter((stem) => isStemIn({ stem, words })).length;
};

const titleTextOf = ({ record }: Pick<Params, 'record'>): string => {
  const sentry = record.payload.provider === 'sentry' ? record.payload.issue : null;
  return [
    record.identifier,
    record.title,
    record.context,
    sentry?.culprit ?? '',
    sentry?.project?.name ?? sentry?.project?.slug ?? '',
  ].join(' ');
};

export const taskFitOf = ({ record, phrases }: Params): TaskFit => {
  const head = wordsOf({ text: titleTextOf({ record }) });
  const all = [...head, ...wordsOf({ text: recordBodyOf({ record }).slice(0, MAX_BODY) })];
  const isWholeIn = ({ words }: WordsParams): boolean =>
    phrases.some((phrase) => heldOf({ phrase, words }) === phrase.stems.length);
  const place = isWholeIn({ words: head }) ? 'title' : isWholeIn({ words: all }) ? 'text' : null;
  return {
    place,
    heldWords: Math.max(0, ...phrases.map((phrase) => heldOf({ phrase, words: all }))),
  };
};
