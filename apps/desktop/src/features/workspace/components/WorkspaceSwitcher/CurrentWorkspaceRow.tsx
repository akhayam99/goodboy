import { FolderPlus } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, IconButton } from '@goodboy/ui';
import type { Workspace } from '@goodboy/types';
import { useAppStore, useRunningHere } from '../../../../store';
import { folderCountLabel } from '../../folderCountLabel';
import { NAMES } from '../../../../shared/utils/names';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { WorkspaceTile } from './WorkspaceTile';

type Props = {
  readonly workspace: Workspace;
  readonly onAddFolder: () => void;
  readonly onManageFolders: () => void;
  readonly onOpenWorkspace: () => void;
};

type ActiveParams = {
  readonly active: number;
};

const activeLabel = ({ active }: ActiveParams): string => {
  if (active === 0) {
    return 'nothing active';
  }
  return active === 1 ? '1 session active' : `${active} sessions active`;
};

export const CurrentWorkspaceRow = ({
  workspace,
  onAddFolder,
  onManageFolders,
  onOpenWorkspace,
}: Props) => {
  const foldersLabel = useAppStore((state) =>
    folderCountLabel({ projects: state.projects, workspaceId: workspace.id }),
  );
  const running = useRunningHere();

  return (
    <section
      aria-label={`Current workspace: ${workspace.name}`}
      data-workspace-current=""
      className="flex flex-col gap-2 rounded-md bg-muted p-2"
    >
      <div className="flex min-w-0 items-center gap-2">
        <WorkspaceTile workspace={workspace} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-ui text-foreground">{workspace.name}</span>
          <span className="truncate text-meta text-muted-foreground">
            {foldersLabel} · {activeLabel({ active: running })}
          </span>
        </span>
        <IconButton
          icon={CONCEPT_ICONS.settings}
          label={`Open ${NAMES.workspacePage}`}
          variant="ghost"
          size="xs"
          iconSize={ICON_SIZE.row}
          onClick={onOpenWorkspace}
        />
      </div>
      <div className="flex min-w-0 items-center gap-1">
        <Button size="xs" variant="secondary" onClick={onAddFolder}>
          <FolderPlus size={ICON_SIZE.row} aria-hidden />
          Add project
        </Button>
        <Button size="xs" variant="ghost" onClick={onManageFolders}>
          Manage folders
        </Button>
      </div>
    </section>
  );
};
