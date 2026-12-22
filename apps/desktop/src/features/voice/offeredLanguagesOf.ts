import type { SpokenLanguage } from './voiceTypes';

type Params = {
  readonly spoken: ReadonlyArray<SpokenLanguage>;
};

const ALWAYS_OFFERED: ReadonlyArray<SpokenLanguage> = ['it', 'en'];

export const offeredLanguagesOf = ({ spoken }: Params): ReadonlyArray<SpokenLanguage> => [
  ...new Set([...ALWAYS_OFFERED, ...spoken]),
];
