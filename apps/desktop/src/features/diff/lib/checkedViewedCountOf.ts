import type { FileDiff } from '@goodboy/types';
import type { ViewedState } from './reviewedFiles';
import { viewedCountOf } from './viewedCountOf';

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly stateOf: (file: FileDiff) => ViewedState;
};

export const checkedViewedCountOf = ({ files, stateOf }: Params): number | null =>
  files.some((file) => stateOf(file) === 'checking') ? null : viewedCountOf({ files, stateOf });
