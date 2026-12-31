import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { SectionLabel } from '@goodboy/ui';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import { homeFolder } from '../../../../shared/lib/homeFolder';
import { useAppStore } from '../../../../store';
import { inPlaceFoldersOf } from '../../../../store/slices/project-mounts/inPlaceFoldersOf';
import { FolderCardRow } from './FolderCardRow';
import { MountProjectAction } from './ProjectMountRows/MountProjectAction';

type Props = {
  readonly sessionId: SessionId;
  readonly hold: PointerHold;
};

const HEADING = 'Folder';

export const FolderCard = ({ sessionId, hold }: Props) => {
  const folders = useAppStore(useShallow((state) => inPlaceFoldersOf({ state, sessionId })));
  const loadSessionFolderTurns = useAppStore((state) => state.loadSessionFolderTurns);
  const [home, setHome] = useState<string | null>(null);
  const hasFolders = folders.length > 0;
  const folderWorkspaceId = folders[0]?.workspaceId ?? null;
  const isMountOffered = useAppStore(
    (state) =>
      !(state.sessionProjectMounts[sessionId] ?? []).some((mount) => mount.branch !== '') &&
      state.projects.some(
        (project) => project.workspaceId === folderWorkspaceId && project.kind === 'repo',
      ),
  );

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
        {isMountOffered && folderWorkspaceId !== null ? (
          <MountProjectAction sessionId={sessionId} workspaceId={folderWorkspaceId} />
        ) : null}
      </div>
      {folders.map((folder) => (
        <FolderCardRow key={folder.id} sessionId={sessionId} folder={folder} home={home} />
      ))}
    </section>
  );
};
