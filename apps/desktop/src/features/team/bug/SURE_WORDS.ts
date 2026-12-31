import type { BugSureness } from './bugLookTypes';

export const SURE_WORDS = {
  sure: 'Sure',
  likely: 'Likely',
  guess: 'A guess',
} as const satisfies Record<BugSureness, string>;
