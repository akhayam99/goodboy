import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { NAMES } from '../../../../../shared/utils/names';
import { useState } from 'react';
import { GitFork } from '@goodboy/ui/icons';
import { useShallow } from 'zustand/react/shallow';
import {
  AnchoredPopover,
  Button,
  cn,
  ICON_SIZE,
  Input,
  SegmentedTabs,
  Tooltip,
  useDropdown,
  FOCUS_RING,
} from '@goodboy/ui';
import type { ProjectId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { selectProjectById } from '../../../../../store/slices/projects/selectProjectById';

import { ExistingBranchField } from '../../../../worktree/ExistingBranchField';
import { LevelAddTrigger } from '../../../../../shared/components/LevelAddTrigger';

type Props = {
  readonly sessionId: SessionId;
  readonly projectId: ProjectId;
  readonly projectName: string;
  readonly presentation?: 'host' | 'button' | 'add';
  readonly triggerClassName?: string;
  readonly openEvent?: string;
};

export const NewBranchMountAction = ({
  sessionId,
  projectId,
  projectName,
  presentation = 'button',
  triggerClassName,
  openEvent,
}: Props) => {
  const dropdown = useDropdown({
    align: 'end',
    width: 'w-80',
    expectedHeight: 240,
    ...(openEvent !== undefined && { openEvent }),
  });
  const forkMount = useAppStore((state) => state.forkMount);
  const reportError = useAppStore((state) => state.reportError);
  const project = useAppStore((state) => selectProjectById(state, projectId));
  const mountedBranches = useAppStore(
    useShallow((state) => (state.sessionProjectMounts?.[sessionId] ?? []).map((m) => m.branch)),
  );
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [branch, setBranch] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const label = `${NAMES.newBranch} in ${projectName}`;

  const create = async () => {
    setIsBusy(true);
    try {
      const trimmed = branch.trim();
      await forkMount({
        sessionId,
        projectId,
        ...(trimmed === '' ? {} : { branch: trimmed }),
        ...(mode === 'existing' ? { adoptExistingBranch: true } : {}),
      });
      setBranch('');
      dropdown.close();
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: `Couldn't create a new branch in ${projectName}`,
        error,
        sessionId,
      });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={label}
      trigger={
        presentation === 'host' ? (
          <span aria-hidden data-new-branch-host="" className="block size-0" />
        ) : presentation === 'add' ? (
          <LevelAddTrigger
            ariaLabel={label}
            isExpanded={dropdown.open}
            onClick={() => dropdown.toggle()}
            data-project-new-branch=""
            {...(triggerClassName !== undefined && { className: triggerClassName })}
          />
        ) : (
          <Tooltip
            content={`Add another line of work on ${projectName}, on its own branch`}
            isSuppressed={dropdown.open}
          >
            <button
              type="button"
              data-project-new-branch=""
              aria-label={label}
              aria-haspopup="dialog"
              aria-expanded={dropdown.open}
              onClick={() => dropdown.toggle()}
              className={cn(
                triggerClassName ??
                  cn(
                    'inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-chip text-muted-foreground motion-safe:transition-colors hover:bg-hover hover:text-foreground',
                    FOCUS_RING,
                  ),
              )}
            >
              <GitFork size={ICON_SIZE.row} aria-hidden />
              {presentation === 'button' ? (
                <span className="@max-md:hidden">{NAMES.newBranch}</span>
              ) : null}
            </button>
          </Tooltip>
        )
      }
    >
      <div className="flex flex-col gap-default p-default">
        <div className="flex flex-col gap-1">
          <span className="text-meta text-foreground">{label}</span>
          <span className="text-meta text-muted-foreground">
            It gets its own branch. The branches already here keep their pull requests.
          </span>
        </div>
        <SegmentedTabs
          ariaLabel="Branch source"
          options={[
            { value: 'new', label: 'New branch', disabled: isBusy },
            { value: 'existing', label: 'Existing branch', disabled: isBusy },
          ]}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setBranch('');
          }}
          size="sm"
        />
        {mode === 'existing' && project !== null ? (
          <ExistingBranchField
            repoRoot={project.rootPath}
            workspaceId={project.workspaceId}
            projectId={projectId}
            value={branch}
            onChange={setBranch}
            disabled={isBusy}
            excludeNames={mountedBranches}
          />
        ) : (
          <Input
            value={branch}
            autoFocus
            disabled={isBusy}
            aria-label="Branch name"
            placeholder="Leave empty to name it automatically"
            onChange={(event) => setBranch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') {
                return;
              }
              event.preventDefault();
              void create();
            }}
            className="h-8 w-full text-meta"
          />
        )}
        <div className="flex items-center justify-end gap-1">
          <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => dropdown.close()}>
            Cancel
          </Button>
          <Button
            size="sm"
            isBusy={isBusy}
            disabled={mode === 'existing' && branch.trim() === ''}
            onClick={() => void create()}
          >
            {isBusy ? 'Creating…' : 'Create branch'}
          </Button>
        </div>
      </div>
    </AnchoredPopover>
  );
};
