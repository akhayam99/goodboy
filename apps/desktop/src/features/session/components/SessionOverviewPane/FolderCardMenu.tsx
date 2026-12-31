import type { Project, SessionId } from '@goodboy/types';
import { IconButton, OverflowMenu, type MenuEntry } from '@goodboy/ui';
import { FolderOpen, GitBranch, Upload } from '@goodboy/ui/icons';
import { openFolder } from '../../../open/openFolder';
import {
  FOLDER_GIT_ACTION_LABEL,
  type FolderGitActions,
} from '../../../workspace/folderGitActions';

type Props = {
  readonly sessionId: SessionId;
  readonly folder: Project;
  readonly git: FolderGitActions;
};

const OPEN_FOLDER = 'Open folder';

const CARD_ACTIONS = ['track', 'publish', 'branches'] as const;

const ACTION_ICON = {
  track: GitBranch,
  publish: Upload,
  branches: GitBranch,
} as const;

export const FolderCardMenu = ({ sessionId, folder, git }: Props) => {
  const isOnline = git.probe?.hasRemoteBranch === true;
  const actions = CARD_ACTIONS.filter(
    (action) => git.actions.includes(action) && (action !== 'branches' || isOnline),
  );
  const open = (): void => void openFolder({ path: folder.rootPath, sessionId });
  if (actions.length === 0) {
    return (
      <IconButton
        size="sm"
        variant="ghost"
        icon={FolderOpen}
        label={`${OPEN_FOLDER} ${folder.name}`}
        tooltip={OPEN_FOLDER}
        onClick={open}
      />
    );
  }
  const entries: ReadonlyArray<MenuEntry> = [
    { kind: 'item', key: 'open', label: OPEN_FOLDER, icon: FolderOpen, onSelect: open },
    ...CARD_ACTIONS.map(
      (action) =>
        ({
          kind: 'item',
          key: action,
          label: FOLDER_GIT_ACTION_LABEL[action],
          icon: ACTION_ICON[action],
          isDisabled: git.busy !== null,
          onSelect: () => git.start({ action }),
        }) satisfies MenuEntry,
    ).filter(({ key }) => actions.includes(key)),
  ];
  return <OverflowMenu label={`More for ${folder.name}`} entries={entries} size="control" />;
};
