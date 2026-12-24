import { terminalKeysOf } from './terminalKeysOf';

type Params = {
  readonly keys: string;
  readonly said: string;
};

const NO_KEY = '|';
const NEGATED = /(?:^|[^\p{L}])(?:non|don'?t|do not|never|mai)(?:[^\p{L}]|$)/iu;
const JOINERS: ReadonlySet<string> = new Set(['poi', 'then', 'e', 'and']);

export const areKeysSaid = ({ keys, said }: Params): boolean => {
  const wanted = terminalKeysOf({ text: keys });
  if (!wanted.isOk || said.trim().endsWith('?') || NEGATED.test(said)) {
    return false;
  }
  const heard = said
    .replace(/\b(?:ctrl|control)[\s+-]*c\b/gi, 'ctrl-c')
    .split(/[^\p{L}\p{M}\p{N}-]+/u)
    .filter((word) => word !== '' && !JOINERS.has(word.toLowerCase()))
    .map((word) => {
      const key = terminalKeysOf({ text: word });
      return key.isOk && key.names.length === 1 ? key.names[0] : NO_KEY;
    });
  const last = heard.length - wanted.names.length;
  for (let start = 0; start <= last; start += 1) {
    if (wanted.names.every((name, offset) => heard[start + offset] === name)) {
      return true;
    }
  }
  return false;
};
