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

type Piece = {
  readonly text: string;
  readonly seed: Seed | null;
};

const MIN_LINE = 8;
const SENTENCE_END = /(?<=[.!?;])\s/;
const CLIPPED = /(?:\u2026|\.\.\.)$/;
const LINE_END = /\r\n|\r|\n/;
const JOINT = /^[\s.,;:!?]+/;

const flatOf = ({ text }: TextParams): string => text.replace(/\s+/g, ' ').trim();

const seedOf = ({ outside }: SeedParams): Seed => ({
  outside,
  flat: flatOf({ text: outside.text }),
  lines: outside.text
    .split(LINE_END)
    .flatMap((line) => [line, ...line.split(SENTENCE_END)])
    .map((line) => flatOf({ text: line }))
    .filter((line) => line.length >= MIN_LINE)
    .sort((left, right) => right.length - left.length),
});

const seedHolding = ({ text, seeds }: FindParams): Seed | null => {
  const flat = flatOf({ text });
  const unclipped = flat.replace(CLIPPED, '').trimEnd();
  return (
    seeds.find((seed) => seed.flat.includes(flat)) ??
    (unclipped.length >= MIN_LINE
      ? seeds.find((seed) => seed.flat.includes(unclipped))
      : undefined) ??
    null
  );
};

const cutPiecesOf = ({ text, seeds }: FindParams): ReadonlyArray<Piece> => {
  const flat = flatOf({ text });
  for (const seed of seeds) {
    const line = seed.lines.find((candidate) => flat.includes(candidate));
    if (line === undefined) {
      continue;
    }
    const start = flat.indexOf(line);
    const before = flat.slice(0, start).trim();
    const after = flat
      .slice(start + line.length)
      .replace(JOINT, '')
      .trim();
    return [
      ...(before === '' ? [] : cutPiecesOf({ text: before, seeds })),
      { text: line, seed },
      ...(after === '' ? [] : cutPiecesOf({ text: after, seeds })),
    ];
  }
  return [{ text, seed: null }];
};

const outsidePiecesOf = ({ text, seeds }: FindParams): ReadonlyArray<Piece> => {
  const whole = seedHolding({ text, seeds });
  if (whole !== null) {
    return [{ text, seed: whole }];
  }
  return text.split(SENTENCE_END).flatMap((sentence): ReadonlyArray<Piece> => {
    const seed = seedHolding({ text: sentence, seeds });
    return seed === null ? cutPiecesOf({ text: sentence, seeds }) : [{ text: sentence, seed }];
  });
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
  const own: string[] = [];
  const kept: string[] = [];
  const framed: string[] = [];
  const quoted = new Map<Seed, string[]>();
  for (const part of framedPartsOf({ text })) {
    if (part.kind === 'framed') {
      framed.push(part.raw);
      continue;
    }
    for (const line of part.text.split(LINE_END)) {
      if (line.trim() === '') {
        [own, kept, ...quoted.values()].forEach((lines) => lines.push(''));
        continue;
      }
      const pieces = outsidePiecesOf({ text: line, seeds });
      const ownLine = pieces.filter((piece) => piece.seed === null).map((piece) => piece.text);
      const keptLine = pieces
        .filter((piece) => piece.seed === null || piece.seed.outside.isDraft === true)
        .map((piece) => piece.text);
      if (ownLine.length > 0) {
        own.push(ownLine.join(' '));
      }
      if (keptLine.length > 0) {
        kept.push(keptLine.join(' '));
      }
      for (const seed of new Set(pieces.map((piece) => piece.seed))) {
        if (seed === null || seed.outside.isDraft === true) {
          continue;
        }
        const said = pieces.filter((piece) => piece.seed === seed).map((piece) => piece.text);
        quoted.set(seed, [...(quoted.get(seed) ?? []), said.join(' ')]);
      }
    }
  }
  return {
    own: linesTextOf({ lines: own }),
    kept: linesTextOf({ lines: kept }),
    framed,
    quotes: [...quoted].map(([seed, lines]) => ({
      source: seed.outside.source,
      text: linesTextOf({ lines }),
    })),
  };
};
