import { useEffect, useState } from 'react';
import { ArrowUp } from '@goodboy/ui/icons';
import { Button, ConfirmPopover, ICON_SIZE, Listbox } from '@goodboy/ui';
import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { READ_FAILED } from '../../../store/slices/notifications/errorRecovery';
import { usePendingAction } from '../../../shared/hooks/usePendingAction';
import { REBASE_FAILURE_TITLE } from '../../session/hooks/useRebaseBranch';
import { BRANCH_PICKER_MAX_WIDTH, branchPickerOption } from '../../worktree/branchPicker';
import { listBranchNames } from '../../worktree/worktree';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly repoPath: string;
  readonly ownBranch: string;
  readonly onDone: () => void;
};

const PICK_LABEL = 'Pick a branch';

type StartParams = {
  readonly ontoBranch: string;
};

export const RebaseOntoRow = ({ sessionId, mountId, repoPath, ownBranch, onDone }: Props) => {
  const reportError = useAppStore((state) => state.reportError);
  const rebaseBranch = useAppStore((state) => state.rebaseBranch);
  const pending = usePendingAction({ sessionId });
  const [chosen, setChosen] = useState<string | null>(null);
  const [branches, setBranches] = useState<ReadonlyArray<string>>([]);

  useEffect(() => {
    let isCurrent = true;
    void listBranchNames({ repoPath })
      .then((found) => {
        if (isCurrent) {
          setBranches(found.filter((name) => name !== ownBranch));
        }
      })
      .catch((error: unknown) => {
        void reportError({
          recovery: READ_FAILED,
          title: "Couldn't list the branches",
          error,
          severity: 'warning',
          sessionId,
        });
      });
    return () => {
      isCurrent = false;
    };
  }, [ownBranch, repoPath, reportError, sessionId]);

  const start = ({ ontoBranch }: StartParams): void => {
    onDone();
    void pending.run({
      key: 'rebase-onto',
      failureTitle: REBASE_FAILURE_TITLE,
      task: () => rebaseBranch({ sessionId, mountId, ontoBranch }),
    });
  };

  return (
    <div className="flex min-w-0 items-center gap-tight text-meta">
      <span className="shrink-0 text-foreground">Rebase on</span>
      <Listbox
        ariaLabel="Rebase on another branch"
        size="sm"
        noun="branch"
        maxPopupWidth={BRANCH_PICKER_MAX_WIDTH}
        searchable
        searchLabel="Search branches"
        searchPlaceholder="Search branches"
        value={chosen ?? ''}
        options={branches.map((name) => branchPickerOption({ name }))}
        onChange={setChosen}
        valueLabel={<span>{chosen ?? PICK_LABEL}</span>}
      />
      {chosen === null ? null : (
        <ConfirmPopover
          role="caution"
          icon={<ArrowUp size={ICON_SIZE.row} aria-hidden />}
          title={`Rebase onto ${chosen}?`}
          description="Your commits replay on top of it."
          note={<p className="text-muted-foreground">A version of the current history is kept.</p>}
          confirmLabel="Rebase"
          onConfirm={() => start({ ontoBranch: chosen })}
          trigger={({ arm }) => (
            <Button size="sm" variant="secondary" onClick={arm}>
              {`Rebase on ${chosen}`}
            </Button>
          )}
        />
      )}
      <Button size="sm" variant="ghost" onClick={onDone}>
        Cancel
      </Button>
    </div>
  );
};
