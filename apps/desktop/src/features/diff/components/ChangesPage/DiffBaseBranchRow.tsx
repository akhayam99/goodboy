import { useState } from 'react';
import { Button, formatError } from '@goodboy/ui';
import type { ProjectId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { BaseBranchSelect } from '../../../worktree/BaseBranchSelect';

type Props = {
  readonly projectId: ProjectId;
  readonly repoPath: string;
  readonly value: string | null;
  readonly onDone: () => void;
};

type CommitParams = {
  readonly candidate: string | null;
};

export const DiffBaseBranchRow = ({ projectId, repoPath, value, onDone }: Props) => {
  const updateProjectBaseBranch = useAppStore((state) => state.updateProjectBaseBranch);
  const [error, setError] = useState<string | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);

  const commit = async ({ candidate }: CommitParams) => {
    const trimmed = candidate?.trim() ?? '';
    const next = trimmed === '' ? null : trimmed;
    if (next === value) {
      onDone();
      return;
    }
    setIsCommitting(true);
    try {
      await updateProjectBaseBranch({ projectId, baseBranch: next });
      setError(null);
      onDone();
    } catch (failure) {
      setError(formatError(failure));
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-tight text-meta">
        <span className="shrink-0 text-foreground">Compare with</span>
        <BaseBranchSelect
          repoPath={repoPath}
          value={value}
          isBusy={isCommitting}
          onCommit={(candidate) => commit({ candidate })}
        />
        <Button size="sm" variant="secondary" onClick={onDone}>
          Done
        </Button>
      </div>
      {error === null ? null : (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
    </div>
  );
};
