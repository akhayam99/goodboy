import type { ReactNode } from 'react';
import { SquareArrowOutUpRight, FolderOpen, Unplug } from '@goodboy/ui/icons';
import type { Project } from '@goodboy/types';
import { Button, CopyButton, ICON_SIZE } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { dispatchWindowEvent } from '../../lib/dispatchWindowEvent';
import { revealInFileManager } from '../../lib/reveal';
import { usePressed } from '../../hooks/usePressed';

import { NAMES } from '../../utils/names';
import { revealLabelOf } from '../../utils/revealLabelOf';
import { BaseBranchSelect } from '../../../features/worktree/BaseBranchSelect';
import { commitBaseBranch } from '../../../features/worktree/commitBaseBranch';
import { ProjectAfterMergeField } from './ProjectAfterMergeField';
import { ProjectDescriptionField } from './ProjectDescriptionField';
import { CHECK_STATE, OPEN_FAILED } from '../../../store/slices/notifications/errorRecovery';

type Props = {
  readonly project: Project;
  readonly busy: boolean;
  readonly shouldFocusDescription?: boolean;
  readonly onUnlink: () => void;
  readonly ignoreField?: ReactNode;
  readonly scriptsField?: ReactNode;
};

export const ProjectRowEditor = ({
  project,
  busy,
  shouldFocusDescription = false,
  onUnlink,
  ignoreField,
  scriptsField,
}: Props) => {
  const reportError = useAppStore((state) => state.reportError);
  const updateProjectBaseBranch = useAppStore((state) => state.updateProjectBaseBranch);
  const isRepo = project.kind === 'repo';
  const pressed = usePressed();

  const openProject = () =>
    dispatchWindowEvent({ name: 'goodboy:open-folder', detail: { path: project.rootPath } });

  const reveal = async () => {
    try {
      await revealInFileManager({ path: project.rootPath });
    } catch (error) {
      void reportError({
        recovery: OPEN_FAILED,
        title: `Couldn't reveal ${project.name}`,
        error,
      });
    }
  };

  const commitBranch = async (candidate: string | null) => {
    try {
      await commitBaseBranch({
        projectId: project.id,
        currentBaseBranch: project.baseBranch ?? null,
        candidate,
        updateProjectBaseBranch,
      });
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: `Couldn't update the base branch of ${project.name}`,
        error,
      });
    }
  };

  return (
    <div className="flex flex-col gap-tight rounded-lg bg-subtle p-default">
      <div className="flex flex-col gap-1">
        <span className="text-meta text-muted-foreground">Description</span>
        <ProjectDescriptionField
          project={project}
          busy={busy}
          shouldFocus={shouldFocusDescription}
        />
      </div>
      {isRepo ? (
        <div className="flex flex-col gap-1">
          <span className="text-meta text-muted-foreground">Base branch</span>
          <BaseBranchSelect
            repoPath={project.rootPath}
            value={project.baseBranch ?? null}
            disabled={busy}
            onCommit={(candidate) => void commitBranch(candidate)}
          />
        </div>
      ) : null}
      {isRepo ? <ProjectAfterMergeField project={project} busy={busy} /> : null}
      <div className="flex flex-col gap-1">
        <span className="text-meta text-muted-foreground">Folder</span>
        <span className="min-w-0 truncate text-code text-meta">{project.rootPath}</span>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            isBusy={pressed.pressedKey === 'reveal'}
            onClick={() => void pressed.press({ key: 'reveal', task: reveal })}
          >
            <FolderOpen size={ICON_SIZE.row} aria-hidden />
            {revealLabelOf()}
          </Button>
          <CopyButton value={project.rootPath} label="path" />
        </div>
        {ignoreField}
      </div>
      {scriptsField}
      <div className="flex items-center justify-between">
        <Button variant="secondary" size="sm" onClick={openProject} disabled={busy}>
          <SquareArrowOutUpRight size={ICON_SIZE.row} aria-hidden />
          Open in editor
        </Button>
        <Button variant="ghost" size="sm" onClick={onUnlink} isBusy={busy}>
          <Unplug size={ICON_SIZE.row} aria-hidden />
          {NAMES.removeLink}
        </Button>
      </div>
    </div>
  );
};
