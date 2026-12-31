import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { folderPlaceIdOf } from '@goodboy/core/auto';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { projectById } from '../../../../../store/slices/projects/projectIndex';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { folderPlaceCopy } from '../../../../../shared/copy/folderPlaceCopy';
import type { ProjectCandidate } from '../../projectCandidate';

const ANOTHER_LINE = 'Not in this session. A branch starts from main.';

type Params = {
  readonly sessionId: SessionId;
  readonly query: string;
};

type Candidates = Readonly<{
  inSession: ReadonlyArray<ProjectCandidate>;
  others: ReadonlyArray<ProjectCandidate>;
  workspaceId: WorkspaceId | null;
}>;

export const useProjectCandidates = ({ sessionId, query }: Params): Candidates => {
  const mounts = useAppStore((state) => state.sessionProjectMounts[sessionId] ?? EMPTY_ARRAY);
  const projects = useAppStore((state) => state.projects);
  const missingIds = useAppStore(
    useShallow((state) =>
      state.projects.flatMap(({ id }) => (state.folderPresence[id] === 'missing' ? [id] : [])),
    ),
  );
  const workspaceId = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.workspaceId ?? null,
  );
  const inSession = useMemo(
    (): ReadonlyArray<ProjectCandidate> => [
      ...projects
        .filter(
          (project) =>
            project.kind === 'folder' &&
            project.workspaceId === workspaceId &&
            project.disconnectedAt === undefined &&
            !mounts.some((mount) => mount.projectId === project.id),
        )
        .map((project) => {
          const isMissing = missingIds.includes(project.id);
          return {
            key: folderPlaceIdOf({ projectId: project.id }),
            name: project.name,
            projectId: project.id,
            line: isMissing ? folderPlaceCopy.folderMissing : folderPlaceCopy.inTheFolder,
            isMounted: true,
            isMissing,
          };
        }),
      ...mounts.map((mount) => ({
        key: mount.mountId,
        name: projectById(projects, mount.projectId)?.name ?? mount.mountName,
        projectId: mount.projectId,
        line: mount.branch,
        isMounted: true,
        isMissing: false,
      })),
    ],
    [missingIds, mounts, projects, workspaceId],
  );
  const others = useMemo((): ReadonlyArray<ProjectCandidate> => {
    const mounted = new Set(mounts.map((mount) => mount.projectId));
    const needle = query.trim().toLowerCase();
    return projects
      .filter(
        (project) =>
          project.workspaceId === workspaceId &&
          !mounted.has(project.id) &&
          project.kind === 'repo',
      )
      .filter((project) => needle === '' || project.name.toLowerCase().includes(needle))
      .map((project) => ({
        key: project.id,
        name: project.name,
        projectId: project.id,
        line: ANOTHER_LINE,
        isMounted: false,
        isMissing: false,
      }));
  }, [mounts, projects, query, workspaceId]);
  return { inSession, others, workspaceId };
};
