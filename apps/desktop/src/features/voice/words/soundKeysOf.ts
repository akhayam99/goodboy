import { soundKeyOf, type SoundRules } from './soundKeyOf';

type Params = {
  readonly text: string;
};

const RULES: ReadonlyArray<SoundRules> = ['it', 'en'];

export const soundKeysOf = ({ text }: Params): ReadonlyArray<string> => [
  ...new Set(RULES.map((rules) => soundKeyOf({ text, rules })).filter((key) => key !== '')),
];
