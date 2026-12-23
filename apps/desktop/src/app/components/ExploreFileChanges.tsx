import { useCallback, useMemo } from 'react';
import type { FileDiff } from '@goodboy/types';
import { ErrorStrip, Skeleton } from '@goodboy/ui';
import { useSessionDiff } from '../../features/diff/hooks/useSessionDiff';
import { DiffView } from '../../features/diff/components/DiffView';
import { worktreeDiff, worktreeFileSides } from '../../features/worktree/worktree';

type Props = {
  readonly sessionDir: string;
  readonly relPath: string;
  readonly baseBranch: string | null;
};

export const ExploreFileChanges = ({ sessionDir, relPath, baseBranch }: Props) => {
  const loader = useCallback(
    () => worktreeDiff({ worktreePath: sessionDir, baseBranch }),
    [sessionDir, baseBranch],
  );
  const loadFileSides = useCallback(
    (file: FileDiff) =>
      worktreeFileSides({ worktreePath: sessionDir, path: file.path, baseBranch }),
    [sessionDir, baseBranch],
  );
  const diff = useSessionDiff({
    sessionId: null,
    worktreePath: null,
    loader,
    watchPath: sessionDir,
  });
  const files = useMemo(
    () => diff.files.filter((file) => file.path === relPath),
    [diff.files, relPath],
  );

  if (diff.loading) {
    return (
      <div role="status" className="flex flex-col gap-tight p-default" aria-label="Loading changes">
        <Skeleton className="h-9 w-full rounded-md" />
        <Skeleton className="h-3 w-3/4 rounded-sm" />
        <Skeleton className="h-3 w-1/2 rounded-sm" />
      </div>
    );
  }
  if (diff.error !== null) {
    return (
      <div className="p-default">
        <ErrorStrip labels={['the changes']} error={new Error(diff.error)} onRetry={diff.refresh} />
      </div>
    );
  }
  if (files.length === 0) {
    return (
      <p className="p-default text-body text-muted-foreground">This file has no changes here.</p>
    );
  }
  return <DiffView files={files} presentation="peek" loadFileSides={loadFileSides} />;
};
