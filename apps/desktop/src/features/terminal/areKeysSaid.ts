import { terminalKeysOf } from './terminalKeysOf';

type Params = {
  readonly keys: string;
  readonly said: string;
};

const NO_KEY = '|';
const JOINERS: ReadonlySet<string> = new Set(['poi', 'then', 'e', 'and']);

export const areKeysSaid = ({ keys, said }: Params): boolean => {
  const wanted = terminalKeysOf({ text: keys });
  if (!wanted.isOk || said.trim().endsWith('?')) {
    return false;
  }
  const heard = said
    .replace(/\b(?:ctrl|control)[\s+-]*c\b/gi, 'ctrl-c')
    .split(/[^\p{L}\p{M}\p{N}-]+/u)
    .filter((word) => word !== '' && !JOINERS.has(word.toLowerCase()))
    .map((word) => {
      const key = terminalKeysOf({ text: word });
      return key.isOk ? key.bytes : NO_KEY;
    })
    .join('');
  return heard.includes(wanted.bytes);
};
