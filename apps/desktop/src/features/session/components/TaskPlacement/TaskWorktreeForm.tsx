import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { NAMES } from '../../../../shared/utils/names';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button, FormActions, Input, SegmentedTabs } from '@goodboy/ui';
import type { SessionExternalTask, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { ExistingBranchField } from '../../../worktree/ExistingBranchField';
import { branchIdentifiersOf } from '../../../../store/slices/sessions/branchIdentifiersOf';
import { selectProjectById } from '../../../../store/slices/projects/selectProjectById';
import { taskBranchPreview } from './taskBranchPreview';

type Props = {
  readonly sessionId: SessionId;
  readonly task: SessionExternalTask;
  readonly onBack: () => void;
  readonly onDone: () => void;
};

export const TaskWorktreeForm = ({ sessionId, task, onBack, onDone }: Props) => {
  const forkMount = useAppStore((state) => state.forkMount);
  const assignSessionExternalTask = useAppStore((state) => state.assignSessionExternalTask);
  const reportError = useAppStore((state) => state.reportError);
  const projectId = useAppStore(
    (state) => task.projectId ?? state.sessionProjectMounts[sessionId]?.[0]?.projectId,
  );
  const projectName = useAppStore((state) =>
    projectId === undefined ? '' : (selectProjectById(state, projectId)?.name ?? ''),
  );
  const preview = useAppStore((state) => taskBranchPreview({ state, sessionId, projectId, task }));
  const project = useAppStore((state) => selectProjectById(state, projectId ?? null));
  const mountedBranches = useAppStore(
    useShallow((state) => (state.sessionProjectMounts?.[sessionId] ?? []).map((m) => m.branch)),
  );
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [branch, setBranch] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const create = async () => {
    if (projectId === undefined) {
      return;
    }
    setIsBusy(true);
    try {
      const trimmed = branch.trim();
      const mount = await forkMount({
        sessionId,
        projectId,
        taskIdentifier: branchIdentifiersOf({ tasks: [task] })[0],
        taskTitle: task.title,
        ...(trimmed === '' ? {} : { branch: trimmed }),
        ...(mode === 'existing' ? { adoptExistingBranch: true } : {}),
      });
      await assignSessionExternalTask({
        sessionId,
        task,
        branch: mount.branch,
        projectId,
      });
      onDone();
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: `Couldn't create a branch for ${task.identifier}`,
        error,
        sessionId,
      });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-default p-default">
      <div className="flex flex-col gap-1">
        <span className="text-ui text-foreground">{`${NAMES.newBranch} for ${task.identifier}`}</span>
        <span className="text-meta text-muted-foreground">
          {projectName === '' ? 'It gets its own branch.' : `${projectName} · from its base branch`}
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
          projectId={project.id}
          value={branch}
          onChange={setBranch}
          disabled={isBusy}
          excludeNames={mountedBranches}
        />
      ) : (
        <>
          <Input
            value={branch}
            autoFocus
            disabled={isBusy}
            aria-label="Branch name"
            placeholder={preview ?? 'Leave empty to name it automatically'}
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
          <span className="text-meta text-muted-foreground">
            {`Leave it empty to use ${preview ?? 'an automatic name'}.`}
          </span>
        </>
      )}
      <FormActions>
        <Button size="sm" variant="ghost" disabled={isBusy} onClick={onBack}>
          Back
        </Button>
        <Button
          size="sm"
          isBusy={isBusy}
          busyLabel="Creating"
          disabled={mode === 'existing' && branch.trim() === ''}
          onClick={() => void create()}
        >
          Create branch
        </Button>
      </FormActions>
    </div>
  );
};
