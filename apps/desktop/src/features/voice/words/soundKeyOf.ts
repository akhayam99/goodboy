export type SoundRules = 'it' | 'en';

type Params = {
  readonly text: string;
  readonly rules: SoundRules;
};

type Rule = readonly [RegExp, string];

const NOT_A_LETTER = /[^\p{L}]/gu;
const ACCENTS = /\p{M}/gu;

const SPELLINGS: ReadonlyArray<Rule> = [
  [/ph/g, 'f'],
  [/x/g, 'ks'],
  [/qu/g, 'kv'],
  [/q/g, 'k'],
];

const ENGLISH: ReadonlyArray<Rule> = [
  [/[ts]ion/g, 'xn'],
  [/sch/g, 'sk'],
  [/sh/g, 'x'],
  [/tch/g, 'q'],
  [/ch/g, 'q'],
  [/dg(?=[eiy])/g, 'j'],
  [/gg(?=[eiy])/g, 'j'],
  [/g(?=[eiy])/g, 'j'],
  [/c(?=[eiy])/g, 's'],
  [/ou(?=r)/g, 'o'],
  [/oo/g, 'u'],
  [/ou/g, 'u'],
  [/ow/g, 'o'],
  [/e[ae]/g, 'i'],
  [/a[iy]/g, 'e'],
  [/i([bdfgklmnprstvz])e$/g, 'e$1'],
  [/([aeiou])([bdfgklmnprstvzc])e$/g, '$1$2'],
];

const ITALIAN: ReadonlyArray<Rule> = [
  [/sch/g, 'sk'],
  [/sc(?=[eiy])/g, 'x'],
  [/sh/g, 'x'],
  [/ch/g, 'k'],
  [/gh/g, 'g'],
  [/cci?(?=[aou])/g, 'k'],
  [/ci(?=[aou])/g, 'q'],
  [/cc?(?=[eiy])/g, 'q'],
  [/dg(?=[eiy])/g, 'j'],
  [/ggi?(?=[aou])/g, 'g'],
  [/gi(?=[aou])/g, 'j'],
  [/gg?(?=[eiy])/g, 'j'],
  [/gn/g, 'n'],
  [/oo/g, 'u'],
  [/ee/g, 'i'],
  [/a[iy]/g, 'e'],
];

const BY_RULES = { en: ENGLISH, it: ITALIAN } as const satisfies Record<
  SoundRules,
  ReadonlyArray<Rule>
>;

const LAST: ReadonlyArray<Rule> = [
  [/ck/g, 'k'],
  [/c/g, 'k'],
  [/h/g, ''],
  [/w/g, 'v'],
  [/y/g, 'i'],
  [/z/g, 's'],
  [/(.)\1/g, '$1'],
];

export const soundKeyOf = ({ text, rules }: Params): string => {
  const letters = text
    .normalize('NFD')
    .replace(ACCENTS, '')
    .toLowerCase()
    .replace(NOT_A_LETTER, '');
  return [...SPELLINGS, ...BY_RULES[rules], ...LAST].reduce(
    (key, [pattern, sound]) => key.replace(pattern, sound),
    letters,
  );
};
