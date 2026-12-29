import { OPEN_FAILED } from '../../../store/slices/notifications/errorRecovery';
import { Lock } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, ICON_WEIGHT, StatusDot } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { openPrivacySettings } from '../../lib/privacySettings';
import type { FolderProblem, UnreadableFolder } from './folderEntry';
import { FolderNotice } from './FolderNotice';
import type { FolderRowContext } from './folderRowContext';
import { FolderRowFrame } from './FolderRowFrame';
import { tildePath } from './tildePath';
import { isOffered } from '../../platform/isOffered';
import { accessRefusedLineOf } from './accessRefusedLineOf';

type Props = FolderRowContext & {
  readonly folder: UnreadableFolder;
};

const STATUS_LABEL = {
  permission_denied: "Can't read",
  not_found: 'Not found',
  not_a_directory: 'Not a folder',
  wsl_folder: 'WSL folder',
  network_folder: 'Network folder',
  other_account: 'Not trusted',
  git_failed: "Can't read",
} as const satisfies Record<FolderProblem, string>;

const PROTECTED_FOLDERS: ReadonlyArray<string> = ['Desktop', 'Documents', 'Downloads'];

type PlaceParams = {
  readonly shown: string;
};

const protectedPlace = ({ shown }: PlaceParams): string => {
  const [home, top] = shown.split(/[\\/]/);
  return home === '~' && top !== undefined && PROTECTED_FOLDERS.includes(top)
    ? `your ${top} folder`
    : 'this folder';
};

export const UnreadableFolderRow = ({ folder, draft, home, isBusy, lead, trailing }: Props) => {
  const reportError = useAppStore((state) => state.reportError);
  const shown = tildePath({ path: folder.path, home });
  const hasPrivacySettings = isOffered({ thing: 'folderPrivacy' });
  const retry = (
    <Button
      variant="ghost"
      size="xs"
      isBusy={isBusy}
      onClick={() => void draft.retry({ pick: folder.pick, path: folder.path })}
    >
      Retry
    </Button>
  );
  const another = (
    <Button
      variant="ghost"
      size="xs"
      isBusy={isBusy}
      onClick={() => void draft.chooseAnother({ pick: folder.pick })}
    >
      Choose another folder
    </Button>
  );
  const notice = (() => {
    switch (folder.problem) {
      case 'permission_denied':
        return (
          <FolderNotice
            tone="danger"
            title={`Allow access to ${shown}.`}
            body={accessRefusedLineOf({ place: protectedPlace({ shown }) })}
            actions={
              <>
                {!hasPrivacySettings ? null : (
                  <Button
                    variant="secondary"
                    size="xs"
                    isBusy={isBusy}
                    onClick={() =>
                      void openPrivacySettings().catch((error: unknown) =>
                        reportError({
                          recovery: OPEN_FAILED,
                          title: "Couldn't open Privacy settings",
                          error,
                        }),
                      )
                    }
                  >
                    Open Privacy settings
                  </Button>
                )}
                {retry}
                {another}
              </>
            }
          />
        );
      case 'not_found':
        return (
          <FolderNotice
            tone="danger"
            title={`${shown} isn't there.`}
            body="It may have moved or been deleted."
            actions={
              <>
                {retry}
                {another}
              </>
            }
          />
        );
      case 'not_a_directory':
        return (
          <FolderNotice
            tone="danger"
            title={`${folder.name} is a file, not a folder.`}
            actions={another}
          />
        );
      case 'wsl_folder':
      case 'network_folder':
        return <FolderNotice tone="danger" title={folder.detail} actions={another} />;
      case 'other_account':
        return (
          <FolderNotice
            tone="danger"
            title={folder.detail}
            actions={
              <>
                {retry}
                {another}
              </>
            }
          />
        );
      case 'git_failed':
        return (
          <FolderNotice
            tone="danger"
            title={`git couldn't read ${folder.name}.`}
            body={folder.detail ?? undefined}
            actions={
              <>
                {retry}
                {another}
              </>
            }
          />
        );
      default: {
        const unreachable: never = folder.problem;
        return unreachable;
      }
    }
  })();
  return (
    <FolderRowFrame
      name={folder.name}
      path={shown}
      icon={<Lock size={ICON_SIZE.hero} weight={ICON_WEIGHT.hero} aria-hidden />}
      lead={lead}
      trailing={trailing}
      meta={
        <span className="flex items-center gap-2 text-meta text-muted-foreground">
          <StatusDot tone="danger" size="sm" />
          {STATUS_LABEL[folder.problem]}
        </span>
      }
      notice={notice}
    />
  );
};
