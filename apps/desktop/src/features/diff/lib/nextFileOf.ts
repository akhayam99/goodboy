import type { FileDiff } from '@goodboy/types';
import type { ViewedState } from './reviewedFiles';

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly stateOf: (file: FileDiff) => ViewedState;
  readonly active: string | null;
};

export const nextFileOf = ({ files, stateOf, active }: Params): string | null => {
  const start = active === null ? -1 : files.findIndex((file) => file.path === active);
  const others = [...files.slice(start + 1), ...files.slice(0, Math.max(start, 0))];
  const changed = others.find((file) => stateOf(file) === 'stale');
  return (changed ?? others.find((file) => stateOf(file) === 'none'))?.path ?? null;
};
