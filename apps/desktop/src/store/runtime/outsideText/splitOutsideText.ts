import { framedPartsOf } from '@goodboy/core/framedPartsOf';
import type { OutsideText } from './types';

type Params = {
  readonly text: string;
  readonly texts: ReadonlyArray<OutsideText>;
};

export type OutsideSplit = {
  readonly own: string;
  readonly kept: string;
  readonly framed: ReadonlyArray<string>;
  readonly quotes: ReadonlyArray<OutsideText>;
};

type Seed = {
  readonly outside: OutsideText;
  readonly flat: string;
  readonly lines: ReadonlyArray<string>;
  readonly phrases: ReadonlyArray<string>;
};

type TextParams = {
  readonly text: string;
};

type FindParams = TextParams & {
  readonly seeds: ReadonlyArray<Seed>;
};

type SeedParams = {
  readonly outside: OutsideText;
};

type Mixed = {
  readonly seed: Seed;
  readonly phrase: string;
};

type Piece = {
  readonly text: string;
  readonly seed: Seed | null;
  readonly mixed: Mixed | null;
  readonly isOwn: boolean;
};

type PieceParams = FindParams & {
  readonly isDoubtful: boolean;
};

type Plain = {
  readonly text: string;
  readonly isDoubtful: boolean;
};

type Read = {
  readonly plain: ReadonlyArray<Plain>;
  readonly framed: ReadonlyArray<string>;
};

const MIN_PHRASE = 8;
const SENTENCE_END = /(?<=[.!?;])\s/;
const CLIPPED = /(?:\u2026|\.\.\.)$/;
const LINE_END = /\r\n|\r|\n/;

const flatOf = ({ text }: TextParams): string => text.replace(/\s+/g, ' ').trim();

const seedOf = ({ outside }: SeedParams): Seed => {
  const lines = outside.text
    .split(LINE_END)
    .flatMap((line) => [line, ...line.split(SENTENCE_END)])
    .map((line) => flatOf({ text: line }));
  return {
    outside,
    flat: flatOf({ text: outside.text }),
    lines,
    phrases: lines.filter((line) => line.length >= MIN_PHRASE && line.includes(' ')),
  };
};

const seedHolding = ({ text, seeds }: FindParams): Seed | null => {
  const flat = flatOf({ text });
  if (flat.length < MIN_PHRASE) {
    return seeds.find((seed) => seed.lines.includes(flat)) ?? null;
  }
  const unclipped = flat.replace(CLIPPED, '').trimEnd();
  return (
    seeds.find((seed) => seed.flat.includes(flat)) ??
    (unclipped.length >= MIN_PHRASE
      ? seeds.find((seed) => seed.flat.includes(unclipped))
      : undefined) ??
    null
  );
};

const mixedOf = ({ text, seeds }: FindParams): Mixed | null => {
  const flat = flatOf({ text });
  for (const seed of seeds) {
    const phrase = seed.phrases.find((candidate) => flat.includes(candidate));
    if (phrase !== undefined) {
      return { seed, phrase };
    }
  }
  return null;
};

const piecesOf = ({ text, seeds, isDoubtful }: PieceParams): ReadonlyArray<Piece> => {
  const whole = seedHolding({ text, seeds });
  if (whole !== null) {
    return [{ text, seed: whole, mixed: null, isOwn: false }];
  }
  return text.split(SENTENCE_END).map((sentence): Piece => {
    const seed = seedHolding({ text: sentence, seeds });
    const mixed = seed === null ? mixedOf({ text: sentence, seeds }) : null;
    return {
      text: sentence,
      seed,
      mixed,
      isOwn: seed === null && mixed === null && !isDoubtful,
    };
  });
};

const readParts = ({ text, seeds }: FindParams): Read => {
  const plain: Plain[] = [];
  const framed: string[] = [];
  let isDoubtful = false;
  let rest: string | null = text;
  while (rest !== null) {
    const parts = framedPartsOf({ text: rest });
    rest = null;
    for (const [index, part] of parts.entries()) {
      if (part.kind === 'plain') {
        plain.push({ text: part.text, isDoubtful });
        continue;
      }
      const [head = '', fence = '', ...inside] = part.raw.split('\n');
      if (seedHolding({ text: head, seeds }) === null) {
        framed.push(part.raw);
        continue;
      }
      isDoubtful = true;
      plain.push({ text: `${head}\n${fence}`, isDoubtful });
      rest = [
        ...inside,
        ...parts.slice(index + 1).map((next) => (next.kind === 'plain' ? next.text : next.raw)),
      ].join('\n');
      break;
    }
  }
  return { plain, framed };
};

type LinesParams = {
  readonly lines: ReadonlyArray<string>;
};

const linesTextOf = ({ lines }: LinesParams): string =>
  lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export const splitOutsideText = ({ text, texts }: Params): OutsideSplit => {
  const seeds = texts.map((outside) => seedOf({ outside })).filter((seed) => seed.flat !== '');
  const read = readParts({ text, seeds });
  const own: string[] = [];
  const kept: string[] = [];
  const quoted = new Map<Seed, string[]>();
  const mixed: Mixed[] = [];
  for (const part of read.plain) {
    for (const line of part.text.split(LINE_END)) {
      if (line.trim() === '') {
        [own, kept, ...quoted.values()].forEach((lines) => lines.push(''));
        continue;
      }
      const pieces = piecesOf({ text: line, seeds, isDoubtful: part.isDoubtful });
      const ownLine = pieces.filter((piece) => piece.isOwn);
      const keptLine = pieces.filter(
        (piece) => piece.seed === null || piece.seed.outside.isDraft === true,
      );
      if (ownLine.length > 0) {
        own.push(ownLine.map((piece) => piece.text).join(' '));
      }
      if (keptLine.length > 0) {
        kept.push(keptLine.map((piece) => piece.text).join(' '));
      }
      mixed.push(...pieces.flatMap((piece) => (piece.mixed === null ? [] : [piece.mixed])));
      for (const seed of new Set(pieces.map((piece) => piece.seed))) {
        if (seed === null || seed.outside.isDraft === true) {
          continue;
        }
        const said = pieces.filter((piece) => piece.seed === seed).map((piece) => piece.text);
        quoted.set(seed, [...(quoted.get(seed) ?? []), said.join(' ')]);
      }
    }
  }
  for (const { seed, phrase } of mixed) {
    const lines = quoted.get(seed) ?? [];
    const isQuoted = flatOf({ text: lines.join(' ') }).includes(phrase);
    if (!isQuoted && seed.outside.isDraft !== true) {
      quoted.set(seed, [...lines, phrase]);
    }
  }
  return {
    own: linesTextOf({ lines: own }),
    kept: linesTextOf({ lines: kept }),
    framed: read.framed,
    quotes: [...quoted].map(([seed, lines]) => ({
      source: seed.outside.source,
      text: linesTextOf({ lines }),
    })),
  };
};
