type Params = {
  readonly text: string;
};

type Key = {
  readonly label: string;
  readonly bytes: string;
};

export type TerminalKeys =
  | {
      readonly isOk: true;
      readonly label: string;
      readonly names: ReadonlyArray<string>;
      readonly bytes: string;
      readonly hasInterrupt: boolean;
      readonly isInterruptOnly: boolean;
    }
  | { readonly isOk: false; readonly reason: string };

const MAX_KEYS = 6;
const ESC = '\u001b';
const INTERRUPT: Key = { label: 'Ctrl C', bytes: '\u0003' };
const ENTER: Key = { label: 'Enter', bytes: '\r' };
const ESCAPE: Key = { label: 'Esc', bytes: ESC };
const SPACE: Key = { label: 'Space', bytes: ' ' };
const UP: Key = { label: 'Up', bytes: `${ESC}[A` };
const DOWN: Key = { label: 'Down', bytes: `${ESC}[B` };
const RIGHT: Key = { label: 'Right', bytes: `${ESC}[C` };
const LEFT: Key = { label: 'Left', bytes: `${ESC}[D` };

const NAMED: Readonly<{ [word: string]: Key }> = {
  y: { label: 'Y', bytes: 'y' },
  n: { label: 'N', bytes: 'n' },
  enter: ENTER,
  return: ENTER,
  invio: ENTER,
  esc: ESCAPE,
  escape: ESCAPE,
  tab: { label: 'Tab', bytes: '\t' },
  space: SPACE,
  spazio: SPACE,
  up: UP,
  su: UP,
  down: DOWN,
  giu: DOWN,
  right: RIGHT,
  destra: RIGHT,
  left: LEFT,
  sinistra: LEFT,
  ctrlc: INTERRUPT,
};

const IGNORED: ReadonlySet<string> = new Set(['arrow', 'freccia', 'key', 'tasto', 'then', 'poi']);

const NOT_A_KEY =
  'I can press Y, N, a digit, Enter, Esc, Tab, Space, an arrow or Ctrl C, six keys at most.';

const keyWordsOf = ({ text }: Params): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(?:ctrl|control)[\s+-]*c\b/g, 'ctrlc')
    .split(/[\s,+]+/)
    .filter((word) => word !== '' && !IGNORED.has(word));

export const terminalKeysOf = ({ text }: Params): TerminalKeys => {
  const words = keyWordsOf({ text });
  if (words.length === 0 || words.length > MAX_KEYS) {
    return { isOk: false, reason: NOT_A_KEY };
  }
  const keys: Key[] = [];
  for (const word of words) {
    const key = /^[0-9]$/.test(word) ? { label: word, bytes: word } : NAMED[word];
    if (key === undefined) {
      return { isOk: false, reason: NOT_A_KEY };
    }
    keys.push(key);
  }
  return {
    isOk: true,
    label: keys.map((key) => key.label).join(', '),
    names: keys.map((key) => key.label),
    bytes: keys.map((key) => key.bytes).join(''),
    hasInterrupt: keys.includes(INTERRUPT),
    isInterruptOnly: keys.every((key) => key === INTERRUPT),
  };
};
