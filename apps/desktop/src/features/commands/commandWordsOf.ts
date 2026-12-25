import type { CommandPhrases } from './commandPhrases';
import { EVERYDAY_WORDS } from './everydayWords';
import { COMMAND_MAP } from './map/commandMap';

type Language = keyof CommandPhrases;

type Counts = ReadonlyMap<string, number>;

type CountParams = {
  readonly language: Language;
};

type Params = {
  readonly languages: ReadonlyArray<Language>;
};

type WordParams = {
  readonly word: string;
};

type OwnParams = Params & {
  readonly language: Language;
};

const LANGUAGES: ReadonlyArray<Language> = ['it', 'en', 'es', 'fr', 'de'];
const MAX_WORDS = 96;
const NOT_A_WORD = /[^\p{L}\p{N}]+/u;
const ONLY_DIGITS = /^\p{N}+$/u;

const wordCountsOf = ({ language }: CountParams): Counts => {
  const counts = new Map<string, number>();
  for (const command of COMMAND_MAP) {
    const words = new Set(
      (command.phrases[language] ?? []).flatMap((phrase) => phrase.toLowerCase().split(NOT_A_WORD)),
    );
    for (const word of words) {
      if (word === '' || ONLY_DIGITS.test(word)) {
        continue;
      }
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return counts;
};

const COUNTS: ReadonlyMap<Language, Counts> = new Map(
  LANGUAGES.map((language) => [language, wordCountsOf({ language })]),
);

const ownWordsOf = ({ language, languages }: OwnParams): ReadonlyArray<string> => {
  const others = languages.filter((other) => other !== language);
  const isOwn = ({ word }: WordParams): boolean =>
    others.every(
      (other) => COUNTS.get(other)?.has(word) !== true && !EVERYDAY_WORDS[other].includes(word),
    );
  const said = [...(COUNTS.get(language) ?? new Map<string, number>())]
    .filter(([word]) => isOwn({ word }))
    .sort(([wordA, countA], [wordB, countB]) =>
      countA === countB ? Number(wordA > wordB) - Number(wordA < wordB) : countB - countA,
    )
    .slice(0, MAX_WORDS)
    .map(([word]) => word);
  return [...new Set([...said, ...EVERYDAY_WORDS[language].filter((word) => isOwn({ word }))])];
};

export const commandWordsOf = ({
  languages,
}: Params): Readonly<Partial<Record<Language, ReadonlyArray<string>>>> =>
  Object.fromEntries(
    languages
      .map((language) => [language, ownWordsOf({ language, languages })] as const)
      .filter(([, words]) => words.length > 0),
  );
