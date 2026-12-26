import { wordsOf } from '../commands/resolve/wordsOf';

type Params = {
  readonly text: string;
};

export type RefusedChoice = {
  readonly rest: string;
};

type StartParams = {
  readonly words: ReadonlyArray<string>;
  readonly opening: ReadonlyArray<string>;
};

const OPENINGS: ReadonlyArray<ReadonlyArray<string>> = [
  ['none', 'of', 'the', 'above'].join(' '),
  'no one of them',
  'no one of these',
  'no one of those',
  'noone of them',
  'noone of these',
  'none of them',
  'none of these',
  'none of those',
  'not one of them',
  'not one of these',
  'neither of them',
  'neither of these',
  'neither',
  'none',
  'nessuna di queste',
  'nessuna di quelle',
  'nessuna di loro',
  'nessuna delle due',
  'nessuna delle tre',
  'nessuno di questi',
  'nessuno di quelli',
  'nessuno di loro',
  'nessuno dei due',
  'nessuno dei tre',
  'nessuna',
  'nessuno',
  'ninguna de estas',
  'ninguno de estos',
  'ninguna',
  'ninguno',
  'aucune de celles ci',
  'aucun de ceux ci',
  'aucune',
  'aucun',
  'keine davon',
  'keiner davon',
  'keins davon',
].map((opening) => opening.split(' '));

const LEADS: ReadonlySet<string> = new Set(['no', 'ok', 'okay', 'well', 'nice', 'allora', 'mmm']);
const WORD = /[\p{L}\p{N}\p{M}]+/gu;
const EDGE = /^[\s,.;:!?…]+/;

const startsWith = ({ words, opening }: StartParams): boolean =>
  opening.every((word, index) => words[index] === word);

export const refusedChoiceOf = ({ text }: Params): RefusedChoice | null => {
  const spans = [...text.matchAll(WORD)].map((match) => ({
    word: wordsOf({ text: match[0].toLowerCase() }).join(''),
    end: match.index + match[0].length,
  }));
  for (const skipped of [0, 1]) {
    if (skipped === 1 && !LEADS.has(spans[0]?.word ?? '')) {
      return null;
    }
    const words = spans.slice(skipped).map(({ word }) => word);
    const opening = OPENINGS.find((candidate) => startsWith({ words, opening: candidate }));
    const last = opening === undefined ? undefined : spans[skipped + opening.length - 1];
    if (last !== undefined) {
      return { rest: text.slice(last.end).replace(EDGE, '').trim() };
    }
  }
  return null;
};
