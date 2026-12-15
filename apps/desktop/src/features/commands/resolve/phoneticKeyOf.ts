type Params = {
  readonly word: string;
};

const VOWELS = 'aeiouy';

const REWRITES: ReadonlyArray<readonly [string, string]> = [
  ['ph', 'f'],
  ['ck', 'k'],
  ['ch', 'k'],
  ['dg', 'g'],
  ['gh', 'g'],
  ['gg', 'g'],
  ['sc', 's'],
  ['kn', 'n'],
  ['wr', 'r'],
  ['qu', 'k'],
  ['x', 'ks'],
  ['z', 's'],
  ['w', 'v'],
  ['c', 'k'],
  ['q', 'k'],
  ['h', ''],
];

export const phoneticKeyOf = ({ word }: Params): string => {
  const rewritten = REWRITES.reduce((text, [from, to]) => text.split(from).join(to), word);
  let key = '';
  for (const ch of rewritten) {
    if (VOWELS.includes(ch) && key.length > 0) {
      continue;
    }
    if (key.at(-1) === ch) {
      continue;
    }
    key += ch;
  }
  return key;
};
