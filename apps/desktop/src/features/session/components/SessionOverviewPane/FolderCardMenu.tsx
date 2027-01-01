import type { Project, SessionId } from '@goodboy/types';
import { IconButton } from '@goodboy/ui';
import { FolderOpen } from '@goodboy/ui/icons';
import { openFolderAction } from '../../../actions/openFolderAction';
import { WorkFolderMenu } from '../../../actions/WorkFolderMenu';
import { openFolder } from '../../../open/openFolder';
import type { FolderGitActions } from '../../../workspace/folderGitActions';

type Props = {
  readonly sessionId: SessionId;
  readonly folder: Project;
  readonly git: FolderGitActions;
};

const OPEN_FOLDER = 'Open folder';

const CARD_ACTIONS = ['track', 'publish', 'branches'] as const;

type CardActionParams = {
  readonly action: (typeof CARD_ACTIONS)[number];
};

export const FolderCardMenu = ({ sessionId, folder, git }: Props) => {
  const isOnline = git.probe?.hasRemoteBranch === true;
  const isOffered = ({ action }: CardActionParams): boolean =>
    git.actions.includes(action) && (action !== 'branches' || isOnline);
  const startOf = ({ action }: CardActionParams): (() => void) | null =>
    isOffered({ action }) ? () => git.start({ action }) : null;
  const open = (): void => void openFolder({ path: folder.rootPath, sessionId });
  if (!CARD_ACTIONS.some((action) => isOffered({ action }))) {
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
  return (
    <WorkFolderMenu
      target={{
        kind: 'workFolder',
        facts: {
          name: folder.name,
          isBusy: git.busy !== null,
          onOpen: () => openFolderAction({ path: folder.rootPath, sessionId }),
          onTrack: startOf({ action: 'track' }),
          onPublish: startOf({ action: 'publish' }),
          onBranches: startOf({ action: 'branches' }),
        },
      }}
    />
  );
};
