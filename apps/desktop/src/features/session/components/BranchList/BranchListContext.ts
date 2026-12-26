import { createContext } from 'react';
import type { MountDiffStat } from '../../../../store';
import type { Session } from '@goodboy/types';

export type BranchListContextValue = Readonly<{
  session: Session;
  newRowIds: ReadonlySet<string>;
  isBatchSettled: boolean;
  diffStatByPath: ReadonlyMap<string, MountDiffStat>;
}>;

export const BranchListContext = createContext<BranchListContextValue | null>(null);
