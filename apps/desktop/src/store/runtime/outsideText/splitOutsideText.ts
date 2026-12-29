import { framedPartsOf } from '@goodboy/core/framedPartsOf';
import { pullRequestSentencesOf } from '../../slices/turn/reach/pullRequestSentencesOf';
import { sentencesOf } from './sentencesOf';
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
  readonly isPullRequestRefused: boolean;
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

type Trust = 'typed' | 'doubtful' | 'unknown';

type PieceParams = FindParams & {
  readonly trust: Trust;
};

type Plain = {
  readonly text: string;
  readonly trust: Trust;
};

type HoldsParams = {
  readonly flat: string;
  readonly phrase: string;
};

type Read = {
  readonly plain: ReadonlyArray<Plain>;
  readonly framed: ReadonlyArray<string>;
};

const UNKNOWN_SOURCE = 'an unknown source';
const MIN_PHRASE = 8;
const LETTER = /\p{L}/u;
const WORD_CHARACTER = /[\p{L}\p{N}_]/u;
const CLIPPED = /(?:\u2026|\.\.\.)$/;
const LINE_END = /\r\n|\r|\n/;

const flatOf = ({ text }: TextParams): string => text.replace(/\s+/g, ' ').trim();

const isPhrase = ({ text }: TextParams): boolean =>
  text.split(' ').filter((word) => LETTER.test(word)).length > 1;

const holdsPhrase = ({ flat, phrase }: HoldsParams): boolean => {
  let at = flat.indexOf(phrase);
  while (at !== -1) {
    const before = flat[at - 1] ?? '';
    const after = flat[at + phrase.length] ?? '';
    if (!WORD_CHARACTER.test(before) && !WORD_CHARACTER.test(after)) {
      return true;
    }
    at = flat.indexOf(phrase, at + 1);
  }
  return false;
};

const seedOf = ({ outside }: SeedParams): Seed => {
  const lines = [...outside.text.split(LINE_END), ...sentencesOf({ text: outside.text })].map(
    (line) => flatOf({ text: line }),
  );
  return {
    outside,
    flat: flatOf({ text: outside.text }),
    lines,
    phrases: lines.filter((line) => isPhrase({ text: line })),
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
    const phrase = seed.phrases.find((candidate) => holdsPhrase({ flat, phrase: candidate }));
    if (phrase !== undefined) {
      return { seed, phrase };
    }
  }
  return null;
};

const linePiecesOf = ({ text, seeds, trust }: PieceParams): ReadonlyArray<Piece> => {
  const whole = seedHolding({ text, seeds });
  if (whole !== null) {
    return [{ text, seed: whole, mixed: null, isOwn: false }];
  }
  return sentencesOf({ text }).map((sentence): Piece => {
    const seed = seedHolding({ text: sentence, seeds });
    const mixed = seed === null ? mixedOf({ text: sentence, seeds }) : null;
    return {
      text: sentence,
      seed,
      mixed,
      isOwn: seed === null && mixed === null && trust === 'typed',
    };
  });
};

const readParts = ({ text, seeds }: FindParams): Read => {
  const plain: Plain[] = [];
  const framed: string[] = [];
  let trust: Trust = 'typed';
  let rest: string | null = text;
  while (rest !== null) {
    const parts = framedPartsOf({ text: rest });
    rest = null;
    for (const part of parts) {
      if (part.kind === 'plain') {
        plain.push({ text: part.text, trust });
        continue;
      }
      const [head = '', fence = '', ...inside] = part.raw.split('\n');
      if (seedHolding({ text: head, seeds }) === null) {
        framed.push(part.raw);
        continue;
      }
      trust = 'doubtful';
      if (part.missingFence !== null) {
        plain.push({ text: `${head}\n${fence}`, trust });
        rest = inside.join('\n');
        continue;
      }
      const opened = readParts({ text: part.text, seeds });
      plain.push(
        { text: `${head}\n${fence}`, trust: 'unknown' },
        ...opened.plain.map(({ text: said }): Plain => ({ text: said, trust: 'unknown' })),
        { text: inside.at(-1) ?? '', trust: 'unknown' },
      );
      framed.push(...opened.framed);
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
  const unknown: string[] = [];
  let isPullRequestRefused = false;
  for (const part of read.plain) {
    for (const line of part.text.split(LINE_END)) {
      if (line.trim() === '') {
        [own, kept, unknown, ...quoted.values()].forEach((lines) => lines.push(''));
        continue;
      }
      const pieces = linePiecesOf({ text: line, seeds, trust: part.trust });
      const ownLine = pieces.filter((piece) => piece.isOwn);
      isPullRequestRefused ||= pieces.some(
        (piece) =>
          !piece.isOwn && pullRequestSentencesOf({ text: piece.text }).some((s) => s.isRefused),
      );
      const keptLine = pieces.filter(
        (piece) => piece.seed === null || piece.seed.outside.isDraft === true,
      );
      if (ownLine.length > 0) {
        own.push(ownLine.map((piece) => piece.text).join(' '));
      }
      if (keptLine.length > 0) {
        (part.trust === 'unknown' ? unknown : kept).push(
          keptLine.map((piece) => piece.text).join(' '),
        );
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
  const unknownText = linesTextOf({ lines: unknown });
  return {
    own: linesTextOf({ lines: own }),
    kept: linesTextOf({ lines: kept }),
    framed: read.framed,
    quotes: [
      ...[...quoted].map(([seed, lines]) => ({
        source: seed.outside.source,
        text: linesTextOf({ lines }),
      })),
      ...(unknownText === '' ? [] : [{ source: UNKNOWN_SOURCE, text: unknownText }]),
    ],
    isPullRequestRefused,
  };
};
