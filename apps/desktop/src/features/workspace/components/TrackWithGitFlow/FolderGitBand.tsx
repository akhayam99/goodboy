import { Button } from '@goodboy/ui';
import type { Project } from '@goodboy/types';
import { FolderGitNotice } from '../../../../shared/components/FolderGitNotice';
import { useAppStore } from '../../../../store';
import { FolderGitChips } from './FolderGitChips';
import { FolderGitPanels } from './FolderGitPanels';
import { FOLDER_GIT_ACTION_LABEL } from '../../folderGitActionLabel';
import { folderGitSubline } from './folderGitSubline';
import { useFolderGitActions } from './useFolderGitActions';

type Props = {
  readonly project: Project;
  readonly isInitiallyOpen: boolean;
};

export const FolderGitBand = ({ project, isInitiallyOpen }: Props) => {
  const notice = useAppStore((state) => state.folderGitNotice[project.id] ?? null);
  const git = useFolderGitActions({ project, isTrackInitiallyOpen: isInitiallyOpen });
  const { row, probe, panel } = git;
  const subline = folderGitSubline({ row, probe });
  const isFormOpen = panel === 'track' || panel === 'publish';
  return (
    <div
      role="group"
      aria-label={`${project.name}, git`}
      className="flex min-w-0 flex-col gap-tight empty:hidden"
    >
      {notice === null ? null : <FolderGitNotice project={project} notice={notice} />}
      {row === 'hidden' ? null : (
        <div className="flex min-h-9 min-w-0 flex-wrap items-center gap-tight">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex min-w-0 items-center gap-tight text-ui text-foreground">
              {row === 'local' ? null : 'Git'}
              <FolderGitChips row={row} branch={probe?.branch ?? null} />
            </span>
            {subline === null ? null : (
              <span className="text-meta text-faint-foreground">{subline}</span>
            )}
          </div>
          {isFormOpen ? null : (
            <span className="flex shrink-0 items-center gap-tight">
              {git.actions.map((action) => (
                <Button
                  key={action}
                  size="xs"
                  variant="secondary"
                  isBusy={git.busy === action}
                  disabled={git.busy !== null}
                  onClick={() => git.start({ action })}
                >
                  {FOLDER_GIT_ACTION_LABEL[action]}
                </Button>
              ))}
            </span>
          )}
        </div>
      )}
      <FolderGitPanels project={project} git={git} />
    </div>
  );
};
