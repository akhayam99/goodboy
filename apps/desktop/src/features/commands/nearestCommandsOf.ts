import { commandLabelOf } from '../voice/commandLabelOf';
import { phrasesOf } from './fastLane/phrasesOf';
import type { NearCommand } from './nearCommand';
import { stemOf } from './resolve/stemOf';
import { STOP_WORDS } from './resolve/stopWords';
import { wordsOf } from './resolve/wordsOf';
import type { AnyVoiceCommand } from './voiceCommand';

type Params = {
  readonly text: string;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type TextParams = {
  readonly text: string;
};

type ScoreParams = {
  readonly said: ReadonlyArray<string>;
  readonly phrase: ReadonlyArray<string>;
};

type Scored = NearCommand & {
  readonly score: number;
};

const NEAREST = 2;
const PREFIX = 5;

const keysOf = ({ text }: TextParams): ReadonlyArray<string> =>
  wordsOf({ text })
    .filter((word) => !STOP_WORDS.has(word))
    .map((word) => stemOf({ word }));

type PairParams = {
  readonly a: string;
  readonly b: string;
};

const isSameWord = ({ a, b }: PairParams): boolean =>
  a === b ||
  (a.length >= PREFIX && b.length >= PREFIX && a.slice(0, PREFIX) === b.slice(0, PREFIX));

const phraseScoreOf = ({ said, phrase }: ScoreParams): number => {
  if (said.length === 0 || phrase.length === 0) {
    return 0;
  }
  const shared = said.filter((word) =>
    phrase.some((other) => isSameWord({ a: word, b: other })),
  ).length;
  return (2 * shared) / (said.length + phrase.length);
};

export const nearestCommandsOf = ({ text, commands }: Params): ReadonlyArray<NearCommand> => {
  const said = keysOf({ text });
  const scored: Scored[] = [];
  for (const command of commands) {
    if (command.control !== undefined) {
      continue;
    }
    let best: Scored | null = null;
    for (const phrase of phrasesOf({ phrases: command.phrases })) {
      const score = phraseScoreOf({ said, phrase: keysOf({ text: phrase }) });
      if (score > 0 && (best === null || score > best.score)) {
        best = { commandId: command.id, label: commandLabelOf({ command }), phrase, score };
      }
    }
    if (best !== null) {
      scored.push(best);
    }
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, NEAREST)
    .map(({ commandId, label, phrase }) => ({ commandId, label, phrase }));
};
