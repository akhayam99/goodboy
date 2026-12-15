import { HUNDRED_WORDS } from './hundredWords';
import { NUMBER_CONNECTORS } from './numberConnectors';
import { NUMBER_WORD_TABLE } from './numberWordTable';
import { wordsOf } from './wordsOf';

type Params = {
  readonly text: string;
};

type Role = 'add' | 'hundred' | 'skip';

type Token = {
  readonly word: string;
  readonly value: number;
  readonly role: Role;
};

type Walk = {
  readonly compact: string;
  readonly position: number;
  readonly current: number;
  readonly lastAdd: number;
  readonly counted: number;
};

const MAX_NUMBER = 999;
const MAX_DIGITS = 6;
const MAX_LETTERS = 48;
const FRENCH_EIGHTY = 76;

const TOKENS: ReadonlyArray<Token> = [
  ...NUMBER_WORD_TABLE.map(([word, value]): Token => ({ word, value, role: 'add' })),
  ...HUNDRED_WORDS.map((word): Token => ({ word, value: 100, role: 'hundred' })),
  ...NUMBER_CONNECTORS.map((word): Token => ({ word, value: 0, role: 'skip' })),
].sort((a, b) => b.word.length - a.word.length);

const DIGITS = /^[0-9]+$/;

type StepParams = {
  readonly walk: Walk;
  readonly token: Token;
};

const advanceOf = ({ walk, token }: StepParams): Walk => {
  const next = { ...walk, position: walk.position + token.word.length };
  if (token.role === 'skip') {
    return next;
  }
  const counted = walk.counted + 1;
  if (token.role === 'hundred') {
    return { ...next, counted, lastAdd: 0, current: walk.current === 0 ? 100 : walk.current * 100 };
  }
  if (token.word === 'vingt' && walk.lastAdd === 4) {
    return { ...next, counted, lastAdd: 0, current: walk.current + FRENCH_EIGHTY };
  }
  return { ...next, counted, lastAdd: token.value, current: walk.current + token.value };
};

type WalkParams = {
  readonly walk: Walk;
};

const walkOf = ({ walk }: WalkParams): number | null => {
  if (walk.current > MAX_NUMBER) {
    return null;
  }
  if (walk.position === walk.compact.length) {
    return walk.counted > 0 && walk.current <= MAX_NUMBER ? walk.current : null;
  }
  for (const token of TOKENS) {
    if (!walk.compact.startsWith(token.word, walk.position)) {
      continue;
    }
    const found = walkOf({ walk: advanceOf({ walk, token }) });
    if (found !== null) {
      return found;
    }
  }
  return null;
};

export const numberOfWords = ({ text }: Params): number | null => {
  const compact = wordsOf({ text }).join('');
  if (compact.length === 0 || compact.length > MAX_LETTERS) {
    return null;
  }
  if (DIGITS.test(compact)) {
    return compact.length <= MAX_DIGITS ? Number(compact) : null;
  }
  return walkOf({ walk: { compact, position: 0, current: 0, lastAdd: 0, counted: 0 } });
};
