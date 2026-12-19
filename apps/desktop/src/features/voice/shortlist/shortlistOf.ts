import type { AnyVoiceCommand } from '../../commands/voiceCommand';
import { snapNamesOf } from '../snapNamesOf';
import { VOICE_VERBS } from '../voiceVerbs';
import { commandIndexOf, type IndexEntry } from './commandIndexOf';
import { queryOf } from './queryOf';
import { wordsOf } from './wordsOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly utterance: string;
  readonly place: string;
  readonly isSessionOpen: boolean;
  readonly focusKinds: ReadonlyArray<string>;
  readonly names: ReadonlyArray<string>;
  readonly cap?: number;
};

type ScoreParams = {
  readonly entry: IndexEntry;
  readonly query: ReadonlyMap<string, number>;
  readonly idf: ReadonlyMap<string, number>;
};

type NamesParams = Pick<Params, 'utterance' | 'names'>;

type ContextParams = Pick<Params, 'place' | 'isSessionOpen' | 'focusKinds'> & {
  readonly entry: IndexEntry;
};

type ClauseParams = {
  readonly text: string;
  readonly skip: ReadonlySet<string>;
  readonly entries: ReadonlyArray<IndexEntry>;
  readonly idf: ReadonlyMap<string, number>;
};

type Ranked = {
  readonly entry: IndexEntry;
  readonly order: number;
  readonly score: number;
};

export const SHORTLIST_CAP = 25;
const VERB_BOOST = 1.5;
const COVERAGE_POWER = 1.5;
const CLAUSE_BREAK = /[,;.]|\s(?:e|and|then|poi|quindi)\s/giu;
const VERB_STEMS: ReadonlySet<string> = new Set(
  VOICE_VERBS.flatMap((verb) => wordsOf({ text: verb })),
);

const commandScoreOf = ({ entry, query, idf }: ScoreParams): number => {
  let sum = 0;
  let matched = 0;
  for (const [word, factor] of query) {
    const weight = entry.words.get(word);
    if (weight !== undefined) {
      const boost = VERB_STEMS.has(word) ? VERB_BOOST : 1;
      sum += weight * boost * factor * (idf.get(word) ?? 0);
      matched += factor;
    }
  }
  return sum * matched ** COVERAGE_POWER;
};

const nameStemsOf = ({ utterance, names }: NamesParams): ReadonlySet<string> => {
  const snapped = snapNamesOf({ text: utterance, names }).toLowerCase();
  return new Set(
    names
      .filter((name) => snapped.includes(name.toLowerCase()))
      .flatMap((name) => wordsOf({ text: name })),
  );
};

const isContextOf = ({ entry, place, isSessionOpen, focusKinds }: ContextParams): boolean => {
  const page = entry.page;
  if (page !== 'anywhere' && 'place' in page && page.place === place) {
    return true;
  }
  if (page !== 'anywhere' && 'lens' in page && isSessionOpen) {
    return true;
  }
  return focusKinds.some((kind) => entry.id.startsWith(`${kind}.`));
};

const rankClause = ({ text, skip, entries, idf }: ClauseParams): ReadonlyArray<Ranked> => {
  const query = queryOf({ text, skip });
  return entries
    .map((entry, order) => ({ entry, order, score: commandScoreOf({ entry, query, idf }) }))
    .filter((row) => row.score > 0)
    .sort((left, right) =>
      left.score === right.score ? left.order - right.order : right.score - left.score,
    );
};

export const shortlistOf = ({
  commands,
  utterance,
  place,
  isSessionOpen,
  focusKinds,
  names,
  cap = SHORTLIST_CAP,
}: Params): ReadonlyArray<string> => {
  const { entries, idf } = commandIndexOf({ commands });
  const skip = nameStemsOf({ utterance, names });
  const clauses = utterance
    .split(CLAUSE_BREAK)
    .filter((text) => wordsOf({ text }).length > 0)
    .map((text) => rankClause({ text, skip, entries, idf }));
  const ranked = [rankClause({ text: utterance, skip, entries, idf }), ...clauses];
  const chosen = new Set<string>();
  for (let depth = 0; chosen.size < cap && depth < cap; depth += 1) {
    for (const list of ranked) {
      const row = list[depth];
      if (row !== undefined && chosen.size < cap) {
        chosen.add(row.entry.id);
      }
    }
  }
  for (const entry of entries) {
    if (chosen.size >= cap) {
      break;
    }
    if (isContextOf({ entry, place, isSessionOpen, focusKinds })) {
      chosen.add(entry.id);
    }
  }
  return [...chosen];
};
