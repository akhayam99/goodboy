import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { Button, SectionLabel } from '@goodboy/ui';
import { FolderGitNotice } from '../../../../shared/components/FolderGitNotice';
import { tildePath } from '../../../../shared/components/NewWorkspaceForm/tildePath';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import { homeFolder } from '../../../../shared/lib/homeFolder';
import { useAppStore } from '../../../../store';
import { inPlaceFoldersOf } from '../../../../store/slices/project-mounts/inPlaceFoldersOf';
import { openLens } from '../../openLens';
import { folderCardCopyOf } from './folderCardCopyOf';
import { MountProjectAction } from './ProjectMountRows/MountProjectAction';

type Props = {
  readonly sessionId: SessionId;
  readonly hold: PointerHold;
};

const HEADING = 'Folder';

export const FolderCard = ({ sessionId, hold }: Props) => {
  const folders = useAppStore(useShallow((state) => inPlaceFoldersOf({ state, sessionId })));
  const purposes = useAppStore(
    useShallow((state) => folders.map((folder) => state.folderPurpose[folder.id] ?? null)),
  );
  const notices = useAppStore(
    useShallow((state) => folders.map((folder) => state.folderGitNotice[folder.id] ?? null)),
  );
  const counts = useAppStore((state) => state.sessionFolderSummary[sessionId]?.counts);
  const loadSessionFolderTurns = useAppStore((state) => state.loadSessionFolderTurns);
  const [home, setHome] = useState<string | null>(null);
  const hasFolders = folders.length > 0;
  const hasRepoMount = useAppStore((state) =>
    (state.sessionProjectMounts[sessionId] ?? []).some((mount) => mount.branch !== ''),
  );
  const workspaceId = hasRepoMount ? null : (folders[0]?.workspaceId ?? null);

  useEffect(() => {
    if (!hasFolders) {
      return;
    }
    let isCurrent = true;
    void loadSessionFolderTurns({ sessionId });
    void homeFolder().then((found) => {
      if (isCurrent) {
        setHome(found);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [hasFolders, loadSessionFolderTurns, sessionId]);

  if (!hasFolders) {
    return null;
  }

  return (
    <section
      aria-label={HEADING}
      data-overview-section="folders"
      {...hold.handlers}
      className="flex min-w-0 flex-col gap-1"
    >
      <div className="flex h-7 min-w-0 items-center justify-between gap-tight">
        <SectionLabel label={HEADING} headingLevel={2} />
        {workspaceId === null ? null : (
          <MountProjectAction
            sessionId={sessionId}
            workspaceId={workspaceId}
            presentation="button"
          />
        )}
      </div>
      {folders.map((folder, index) => {
        const copy = folderCardCopyOf({ purpose: purposes[index] ?? null, counts });
        const notice = notices[index] ?? null;
        return (
          <section
            key={folder.id}
            aria-label={`${folder.name}, where agents write`}
            className="flex min-w-0 flex-col gap-tight"
          >
            {notice === null ? null : <FolderGitNotice project={folder} notice={notice} />}
            <div className="flex min-h-10 min-w-0 items-center gap-default">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-ui text-foreground">{folder.name}</span>
                <span className="truncate text-code text-muted-foreground">
                  {tildePath({ path: folder.rootPath, home })}
                </span>
              </span>
              <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
                {copy.changes}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openLens({ sessionId, lens: 'files' })}
              >
                Open in Changes
              </Button>
            </div>
            <p className="text-meta text-muted-foreground">{copy.how}</p>
          </section>
        );
      })}
    </section>
  );
};
