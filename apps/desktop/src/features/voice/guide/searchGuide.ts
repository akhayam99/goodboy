import { queryWordsOf } from '../../settings/guide/queryWordsOf';
import type { GuideSection } from './guideSection';

type Params = {
  readonly sections: ReadonlyArray<GuideSection>;
  readonly query: string;
};

type WordParams = {
  readonly word: string;
};

type Scored = {
  readonly section: GuideSection;
  readonly score: number;
  readonly index: number;
};

type OrderParams = {
  readonly a: Scored;
  readonly b: Scored;
};

const FOUND_MAX = 3;
const PARTS_MAX = 2;
const HEADING_WEIGHT = 2;
const PAGE_WEIGHT = 1.5;
const CHAPTER_WEIGHT = 1.5;
const MIN_WORD = 3;
const PLURAL_MIN = 5;

const FILLER: ReadonlySet<string> = new Set([
  'the',
  'and',
  'for',
  'how',
  'what',
  'where',
  'when',
  'which',
  'does',
  'can',
  'with',
  'from',
  'into',
  'that',
  'this',
  'are',
  'use',
  'work',
  'works',
  'app',
  'come',
  'cosa',
  'dove',
  'che',
  'per',
  'con',
  'una',
  'uno',
  'del',
  'della',
  'funziona',
  'serve',
  'trovo',
]);

const stemOf = ({ word }: WordParams): string =>
  word.length >= PLURAL_MIN && word.endsWith('s') ? word.slice(0, -1) : word;

const guideWordsOf = ({ query }: Pick<Params, 'query'>): ReadonlyArray<string> => [
  ...new Set(
    queryWordsOf({ query: query.replace(/[^\p{L}\p{N}]+/gu, ' ') })
      .filter((word) => word.length >= MIN_WORD && !FILLER.has(word))
      .map((word) => stemOf({ word })),
  ),
];

const byScore = ({ a, b }: OrderParams): number =>
  a.score === b.score ? a.index - b.index : b.score - a.score;

export const searchGuide = ({ sections, query }: Params): ReadonlyArray<GuideSection> => {
  const words = guideWordsOf({ query });
  if (words.length === 0) {
    return [];
  }
  const texts = sections.map((section) => ({
    heading: section.heading.toLowerCase(),
    page: section.page.toLowerCase(),
    all: `${section.page} ${section.heading} ${section.text}`.toLowerCase(),
  }));
  const weights = words.map((word) => {
    const found = texts.filter((text) => text.all.includes(word)).length;
    return found === 0 ? 0 : Math.log(1 + sections.length / found);
  });
  const needed = Math.ceil(words.length / 2);
  const scored = sections.flatMap((section, index): ReadonlyArray<Scored> => {
    const text = texts[index];
    if (text === undefined) {
      return [];
    }
    let sum = 0;
    let matched = 0;
    words.forEach((word, at) => {
      if (!text.all.includes(word)) {
        return;
      }
      matched += 1;
      const place = text.heading.includes(word)
        ? HEADING_WEIGHT
        : text.page.includes(word)
          ? PAGE_WEIGHT
          : 1;
      sum += (weights[at] ?? 0) * place;
    });
    if (matched < needed) {
      return [];
    }
    const cover = (matched / words.length) ** 2;
    const source = section.source === 'guide' ? CHAPTER_WEIGHT : 1;
    return [{ section, score: sum * cover * source, index }];
  });
  const groups = new Map<string, Array<Scored>>();
  for (const entry of [...scored].sort((a, b) => byScore({ a, b }))) {
    const key = `${entry.section.source}:${entry.section.page}:${entry.section.heading}`;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups.values()].slice(0, FOUND_MAX).flatMap((group) => {
    const [best] = group;
    if (best === undefined) {
      return [];
    }
    const parts = group.slice(0, PARTS_MAX).map((entry) => entry.section.text);
    return [{ ...best.section, text: parts.join(' ') }];
  });
};
