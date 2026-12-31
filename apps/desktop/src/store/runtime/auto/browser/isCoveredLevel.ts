import type { AutoLevel } from '@goodboy/core/auto';

type Params = {
  readonly level: AutoLevel;
};

const COVERED_LEVEL = 5;

export const isCoveredLevel = ({ level }: Params): boolean => level === COVERED_LEVEL;
