import { Suspense, useMemo, useState } from 'react';
import { AnchoredPopover, Button, useDropdown, SkeletonRows } from '@goodboy/ui';
import type { SessionEvent, SessionId, WorkspaceId } from '@goodboy/types';
import { pendingMountProposals } from '../../../../../store/slices/project-mounts/materializationProposals';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../store';
import { useRecentProjectIds } from '../../../../../shared/components/ProjectPicker/useRecentProjectIds';

import { NAMES } from '../../../../../shared/utils/names';
import { lazyNamed } from '../../../../../shared/lib/lazyNamed';
import { openWorkspaceProjects } from './openWorkspaceProjects';

const MountProjectList = lazyNamed({
  load: () => import('./MountProjectList'),
  pick: ({ MountProjectList }) => MountProjectList,
});

type Props = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
};

const LABEL = NAMES.mountAProject;

const NO_EVENTS: ReadonlyArray<SessionEvent> = [];

export const MountProjectAction = ({ sessionId, workspaceId }: Props) => {
  const dropdown = useDropdown({ align: 'end', width: 'w-80', expectedHeight: 320 });
  const [isComplete, setIsComplete] = useState(false);
  const availableProjects = useAppStore(
    useShallow((state) => {
      const mounts = state.sessionProjectMounts[sessionId] ?? [];
      return state.projects.filter(
        (project) =>
          project.workspaceId === workspaceId &&
          project.kind === 'repo' &&
          mounts.every((mount) => mount.projectId !== project.id),
      );
    }),
  );
  const recentIds = useRecentProjectIds({ workspaceId });
  const events = useAppStore((state) => state.sessionEvents?.[sessionId] ?? NO_EVENTS);
  const requestedIds = useMemo(
    () => pendingMountProposals({ events }).map((proposal) => proposal.projectId),
    [events],
  );
  const hasRepo = useAppStore((state) =>
    state.projects.some(
      (project) => project.workspaceId === workspaceId && project.kind === 'repo',
    ),
  );
  const toggle = () => {
    setIsComplete(false);
    dropdown.toggle();
  };

  if (!hasRepo) {
    return (
      <Button variant="quiet" size="sm" isFlush onClick={openWorkspaceProjects}>
        {NAMES.addProject}
      </Button>
    );
  }

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={LABEL}
      anchorClassName="shrink-0"
      bodyClassName="max-h-80"
      trigger={
        <Button
          variant="quiet"
          size="sm"
          isFlush
          aria-label={LABEL}
          aria-haspopup="dialog"
          aria-expanded={dropdown.open}
          onClick={toggle}
        >
          {LABEL}
        </Button>
      }
    >
      {isComplete ? null : (
        <Suspense fallback={<SkeletonRows label="Loading folders" />}>
          <MountProjectList
            sessionId={sessionId}
            workspaceId={workspaceId}
            projects={availableProjects}
            recentIds={recentIds}
            requestedIds={requestedIds}
            emptyHint="Every repository is already mounted."
            onDone={() => {
              setIsComplete(true);
              dropdown.close();
            }}
          />
        </Suspense>
      )}
    </AnchoredPopover>
  );
};
