import type { MarkedSegment, ReminderEntry, WorkspaceId } from '@goodboy/types';
import { foldText, type FoldedText } from '../search/findInView/foldText';
import { noteFullOf } from './noteFullOf';
import { noteTitleOf } from './noteTitleOf';

export type NoteHit = Readonly<{
  entry: ReminderEntry;
  title: ReadonlyArray<MarkedSegment>;
  inside: ReadonlyArray<MarkedSegment> | null;
}>;

export type NoteHits = Readonly<{
  hits: ReadonlyArray<NoteHit>;
  more: number;
}>;

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly query: string;
  readonly workspaceId: WorkspaceId;
  readonly max: number;
};

type Found = {
  readonly entry: ReminderEntry;
  readonly rank: number;
};

type EntryParams = {
  readonly entry: ReminderEntry;
};

type RankParams = {
  readonly folded: string;
  readonly phrase: string;
  readonly words: ReadonlyArray<string>;
};

type MarksParams = {
  readonly text: string;
  readonly needles: ReadonlyArray<string>;
};

const MIN_LETTERS = 2;
const NO_HITS: NoteHits = { hits: [], more: 0 };
const LEAD_LETTERS = 18;
const INSIDE_LETTERS = 90;

const foldedEntries = new WeakMap<ReminderEntry, string>();

const foldedOf = ({ entry }: EntryParams): string => {
  const known = foldedEntries.get(entry);
  if (known !== undefined) {
    return known;
  }
  const { folded } = foldText({ text: noteFullOf({ words: entry }) });
  foldedEntries.set(entry, folded);
  return folded;
};

const matchRankOf = ({ folded, phrase, words }: RankParams): number | null => {
  if (folded.includes(phrase)) {
    return 0;
  }
  return words.length > 1 && words.every((word) => folded.includes(word)) ? 1 : null;
};

type SpanParams = {
  readonly source: FoldedText;
  readonly needles: ReadonlyArray<string>;
};

type Span = {
  readonly start: number;
  readonly end: number;
};

const spansOf = ({ source, needles }: SpanParams): ReadonlyArray<Span> =>
  needles
    .flatMap((needle) => {
      const at = source.folded.indexOf(needle);
      const start = source.offsets[at];
      const end = source.offsets[at + needle.length];
      return at === -1 || start === undefined || end === undefined ? [] : [{ start, end }];
    })
    .sort((one, two) => one.start - two.start);

const markedNoteOf = ({ text, needles }: MarksParams): ReadonlyArray<MarkedSegment> => {
  const segments: MarkedSegment[] = [];
  let from = 0;
  for (const { start, end } of spansOf({ source: foldText({ text }), needles })) {
    if (start < from) {
      continue;
    }
    if (start > from) {
      segments.push({ text: text.slice(from, start), isMatch: false });
    }
    segments.push({ text: text.slice(start, end), isMatch: true });
    from = end;
  }
  if (from < text.length) {
    segments.push({ text: text.slice(from), isMatch: false });
  }
  return segments;
};

type HitParams = EntryParams & {
  readonly needles: ReadonlyArray<string>;
};

const foundNoteOf = ({ entry, needles }: HitParams): NoteHit => {
  const titleText = noteTitleOf({ words: entry });
  const title = markedNoteOf({ text: titleText, needles });
  const rest = noteFullOf({ words: entry }).slice(titleText.length).replaceAll('\n', ' ').trim();
  const isInTitle = title.some((segment) => segment.isMatch);
  const at = isInTitle ? undefined : spansOf({ source: foldText({ text: rest }), needles })[0];
  if (at === undefined) {
    return { entry, title, inside: null };
  }
  const start = Math.max(0, at.start - LEAD_LETTERS);
  const piece = rest.slice(start, at.start + INSIDE_LETTERS);
  return { entry, title, inside: markedNoteOf({ text: piece, needles }) };
};

export const noteHitsOf = ({ entries, query, workspaceId, max }: Params): NoteHits => {
  const phrase = foldText({ text: query.trim() }).folded.replaceAll(/\s+/g, ' ');
  if (phrase.length < MIN_LETTERS || query.includes('\n')) {
    return NO_HITS;
  }
  const words = phrase.split(' ').filter((word) => word.length >= MIN_LETTERS);
  const found = entries.flatMap((entry): ReadonlyArray<Found> => {
    const rank = matchRankOf({ folded: foldedOf({ entry }), phrase, words });
    if (rank === null) {
      return [];
    }
    const isElsewhere = entry.workspaceId !== workspaceId;
    return [{ entry, rank: rank + (entry.doneAt === null ? 0 : 2) + (isElsewhere ? 4 : 0) }];
  });
  found.sort((one, two) =>
    one.rank === two.rank ? two.entry.createdAt - one.entry.createdAt : one.rank - two.rank,
  );
  const needles = found.some(({ rank }) => rank % 2 === 0) ? [phrase, ...words] : words;
  return {
    hits: found.slice(0, max).map(({ entry }) => foundNoteOf({ entry, needles })),
    more: Math.max(0, found.length - max),
  };
};
