import type { Tone } from './tint';

const PERSON_TONES: ReadonlyArray<Tone> = ['info', 'success', 'primary', 'merged', 'draft'];

type Params = {
  readonly name: string;
};

export const personToneOf = ({ name }: Params): Tone => {
  let hash = 0;
  for (const char of name.trim().toLowerCase()) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return PERSON_TONES[hash % PERSON_TONES.length] ?? 'info';
};
