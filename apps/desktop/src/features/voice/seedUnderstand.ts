import type { Understand } from '../commands/voicePorts';
import { SEED_PHRASES } from './seedPhrases';

type TextParams = {
  readonly text: string;
};

const normalOf = ({ text }: TextParams): string =>
  text
    .toLowerCase()
    .replace(/[.!?,]/g, ' ')
    .split(' ')
    .filter((word) => word !== '')
    .join(' ');

export const seedUnderstand: Understand = async ({ text }) => {
  const said = normalOf({ text });
  return SEED_PHRASES.find((seed) => seed.phrase === said)?.steps ?? null;
};
