import type { AnyVoiceCommand } from '../../commands/voiceCommand';
import { choiceEntries } from '../../commands/resolve/entries/choiceEntries';
import { COMMAND_SUMMARIES } from '../commandSummaries';
import { wordsOf } from './wordsOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type CommandParams = {
  readonly command: AnyVoiceCommand;
};

type WeightParams = {
  readonly words: Map<string, number>;
  readonly text: string;
  readonly weight: number;
};

export type IndexEntry = {
  readonly id: string;
  readonly page: AnyVoiceCommand['page'];
  readonly words: ReadonlyMap<string, number>;
};

export type CommandIndex = {
  readonly entries: ReadonlyArray<IndexEntry>;
  readonly idf: ReadonlyMap<string, number>;
};

const ID_WEIGHT = 1.5;
const VERB_WEIGHT = 2;
const SUMMARY_WEIGHT = 1.5;
const PHRASE_WEIGHT = 1;

const cache = new WeakMap<ReadonlyArray<AnyVoiceCommand>, CommandIndex>();

const addWords = ({ words, text, weight }: WeightParams): void => {
  for (const word of wordsOf({ text })) {
    words.set(word, Math.max(words.get(word) ?? 0, weight));
  }
};

const indexEntryOf = ({ command }: CommandParams): IndexEntry => {
  const words = new Map<string, number>();
  addWords({ words, text: command.id, weight: ID_WEIGHT });
  addWords({ words, text: command.verb ?? '', weight: VERB_WEIGHT });
  addWords({ words, text: command.keptNoun ?? '', weight: VERB_WEIGHT });
  addWords({ words, text: COMMAND_SUMMARIES[command.id] ?? '', weight: SUMMARY_WEIGHT });
  for (const spec of Object.values(command.args)) {
    for (const entry of choiceEntries({ choices: spec.choices ?? [] })) {
      addWords({
        words,
        text: [entry.label, ...entry.secondary].join(' '),
        weight: SUMMARY_WEIGHT,
      });
    }
  }
  for (const phrase of [...command.phrases.en, ...command.phrases.it]) {
    addWords({ words, text: phrase, weight: PHRASE_WEIGHT });
  }
  return { id: command.id, page: command.page, words };
};

export const commandIndexOf = ({ commands }: Params): CommandIndex => {
  const cached = cache.get(commands);
  if (cached !== undefined) {
    return cached;
  }
  const entries = commands
    .filter((command) => command.control === undefined)
    .map((command) => indexEntryOf({ command }));
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const word of entry.words.keys()) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const idf = new Map<string, number>(
    [...counts.entries()].map(([word, count]) => [word, Math.log(1 + entries.length / count)]),
  );
  const index = { entries, idf };
  cache.set(commands, index);
  return index;
};
