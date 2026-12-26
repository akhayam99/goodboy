import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectMountBaseBranch } from '../../selectors';

export type MountStatTarget = {
  readonly worktreePath: string;
  readonly baseBranch: string | null;
};

const EMPTY_MOUNT_TARGET_CELLS: ReadonlyArray<string | null> = [];

type DecodeParams = {
  readonly cells: ReadonlyArray<string | null>;
};

const decodeMountTargets = ({ cells }: DecodeParams): ReadonlyArray<MountStatTarget> => {
  const targets: MountStatTarget[] = [];
  for (let index = 0; index + 1 < cells.length; index += 2) {
    const worktreePath = cells[index];
    if (worktreePath != null) {
      targets.push({ worktreePath, baseBranch: cells[index + 1] ?? null });
    }
  }
  return targets;
};

type Params = {
  readonly sessionId: SessionId | null;
};

export const useMountStatTargets = ({ sessionId }: Params): ReadonlyArray<MountStatTarget> => {
  const targetCells = useAppStore(
    useShallow((s) => {
      if (sessionId == null) {
        return EMPTY_MOUNT_TARGET_CELLS;
      }
      const rows = s.sessionWorktreeRecords?.[sessionId];
      if (rows == null || rows.length === 0) {
        return EMPTY_MOUNT_TARGET_CELLS;
      }
      return rows.flatMap((row): ReadonlyArray<string | null> =>
        row.worktreePath === ''
          ? []
          : [
              row.worktreePath,
              selectMountBaseBranch({ state: s, sessionId, path: row.worktreePath }),
            ],
      );
    }),
  );
  return useMemo(() => decodeMountTargets({ cells: targetCells }), [targetCells]);
};
