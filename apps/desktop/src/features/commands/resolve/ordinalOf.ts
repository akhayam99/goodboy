import { numberOfWords } from './numberOfWords';
import { wordsOf } from './wordsOf';

type Params = {
  readonly spoken: string;
};

const MAX_ORDINAL = 3;

const FILLER: ReadonlySet<string> = new Set([
  'the',
  'one',
  'il',
  'lo',
  'la',
  'le',
  'el',
  'l',
  'number',
  'numero',
  'nummer',
  'option',
  'opzione',
  'opcion',
  'n',
  'das',
  'der',
  'die',
]);

const ORDINALS: ReadonlyMap<string, number> = new Map([
  ['first', 1],
  ['second', 2],
  ['third', 3],
  ['prima', 1],
  ['primo', 1],
  ['seconda', 2],
  ['secondo', 2],
  ['terza', 3],
  ['terzo', 3],
  ['primera', 1],
  ['primero', 1],
  ['segunda', 2],
  ['segundo', 2],
  ['tercera', 3],
  ['tercero', 3],
  ['premier', 1],
  ['premiere', 1],
  ['seconde', 2],
  ['deuxieme', 2],
  ['troisieme', 3],
  ['erste', 1],
  ['erster', 1],
  ['ersten', 1],
  ['zweite', 2],
  ['zweiter', 2],
  ['dritte', 3],
  ['dritter', 3],
]);

type RangeParams = {
  readonly value: number | null;
};

const inRange = ({ value }: RangeParams): number | null =>
  value !== null && value >= 1 && value <= MAX_ORDINAL ? value : null;

export const ordinalOf = ({ spoken }: Params): number | null => {
  const words = wordsOf({ text: spoken });
  const rest = words.filter((word) => !FILLER.has(word));
  if (rest.length === 0) {
    return words.length === 1 ? inRange({ value: numberOfWords({ text: spoken }) }) : null;
  }
  if (rest.length > 1) {
    return null;
  }
  const word = rest[0] ?? '';
  return inRange({ value: ORDINALS.get(word) ?? numberOfWords({ text: word }) });
};
