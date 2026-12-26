import { useEffect, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { readMockMountDiffStat } from '../../../shared/lib/mockFixtures';
import { loadMountChangedFiles } from './loadMountChangedFiles';
import { useMountDiffRevision } from './useMountDiffRevision';
import { useMountStatTargets } from './hooks/useMountStatTargets';

export type MountDiffStat = {
  readonly additions: number;
  readonly deletions: number;
  readonly files: number | null;
};

const EMPTY_MOUNT_DIFF_STATS: ReadonlyMap<string, MountDiffStat> = new Map();

type LoadMountDiffStatParams = {
  readonly worktreePath: string;
  readonly baseBranch: string | null;
  readonly revision: string;
};

const NO_MOUNT_DIFF_STAT: MountDiffStat = { additions: 0, deletions: 0, files: null };

const loadMountDiffStat = async ({
  worktreePath,
  baseBranch,
  revision,
}: LoadMountDiffStatParams): Promise<MountDiffStat> => {
  const mocked = readMockMountDiffStat({ worktreePath });
  if (mocked !== null) {
    return { ...mocked, files: mocked.files ?? null };
  }
  const summary = await loadMountChangedFiles({ worktreePath, baseBranch, revision });
  if (summary === null) {
    return NO_MOUNT_DIFF_STAT;
  }
  return {
    additions: summary.additions,
    deletions: summary.deletions,
    files: summary.paths.length,
  };
};

export const useMountDiffStats = (
  sessionId: SessionId | null,
): ReadonlyMap<string, MountDiffStat> => {
  const targets = useMountStatTargets({ sessionId });
  const revision = useMountDiffRevision({ sessionId });

  const [stats, setStats] = useState<ReadonlyMap<string, MountDiffStat>>(EMPTY_MOUNT_DIFF_STATS);

  useEffect(() => {
    if (targets.length === 0) {
      setStats(EMPTY_MOUNT_DIFF_STATS);
      return;
    }
    let cancelled = false;
    void Promise.all(
      targets.map(async ({ worktreePath, baseBranch }) => {
        const stat = await loadMountDiffStat({ worktreePath, baseBranch, revision });
        return [worktreePath, stat] satisfies readonly [string, MountDiffStat];
      }),
    ).then((entries) => {
      if (cancelled) {
        return;
      }
      setStats(new Map(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [targets, revision]);

  return stats;
};
