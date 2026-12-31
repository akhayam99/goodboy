import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { inPlaceFoldersOf } from '../../../../store/slices/project-mounts/inPlaceFoldersOf';
import { findMountById } from '../../../../store/slices/project-mounts/findMountById';
import { recoverSoleMount } from '../../../../store/slices/project-mounts/recoverSoleMount';
import { selectAutomaticTurnMount } from '../../../../store/slices/project-mounts/selectAutomaticTurnMount';
import { selectSelectedMountId } from '../../../../store/slices/project-mounts/selectedMountId';
import { selectWritableMounts } from '../../../../store/slices/project-mounts/selectors';
import { scratchDirPrepare } from '../../../worktree/worktree';
import { selectExploreMount, type ExploreTarget } from '../../../explore/selectExploreMount';
import { exploreGroupsOf, type ExploreGroup } from '../exploreGroupsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly pinnedPath?: string;
  readonly onPick?: (params: PickParams) => void;
};

type PickParams = {
  readonly mountPath: string | null;
};

type Scratch = {
  readonly sessionId: SessionId;
  readonly path: string | null;
};

export type ExploreRootView = {
  readonly target: ExploreTarget;
  readonly isResolving: boolean;
  readonly groups: ReadonlyArray<ExploreGroup>;
  readonly rowCount: number;
  readonly pick: (params: PickParams) => void;
};

export const useExploreRoot = ({ sessionId, pinnedPath, onPick }: Params): ExploreRootView => {
  const storedPath = useAppStore((state) => state.exploreMountPath[sessionId] ?? null);
  const requestedPath = pinnedPath ?? storedPath;
  const views = useAppStore((state) => state.sessionMounts?.[sessionId]);
  const projectMounts = useAppStore((state) => state.sessionProjectMounts?.[sessionId]);
  const activeMountId = useAppStore((state) => selectSelectedMountId({ state, sessionId }));
  const projects = useAppStore((state) => state.projects);
  const folders = useAppStore(useShallow((state) => inPlaceFoldersOf({ state, sessionId })));
  const setExploreMountPath = useAppStore((state) => state.setExploreMountPath);

  const mountState = useMemo(
    () => ({
      sessionMounts: views === undefined ? {} : { [sessionId]: views },
      sessionProjectMounts: projectMounts === undefined ? {} : { [sessionId]: projectMounts },
    }),
    [views, projectMounts, sessionId],
  );
  const mounts = useMemo(
    () => selectWritableMounts({ state: mountState, sessionId }),
    [mountState, sessionId],
  );
  const fallback = useMemo(
    () =>
      findMountById({ mounts, mountId: activeMountId }) ??
      recoverSoleMount({ mounts }) ??
      selectAutomaticTurnMount({ state: mountState, sessionId }),
    [mounts, activeMountId, mountState, sessionId],
  );

  const folder =
    mounts.length > 0
      ? null
      : (folders.find((candidate) => candidate.rootPath === requestedPath) ?? folders[0] ?? null);
  const shouldPrepareScratch = mounts.length === 0 && folder === null;
  const [scratch, setScratch] = useState<Scratch | null>(null);
  useEffect(() => {
    if (!shouldPrepareScratch) {
      return;
    }
    let isCancelled = false;
    scratchDirPrepare({ sessionId })
      .then((path) => {
        if (!isCancelled) {
          setScratch({ sessionId, path });
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setScratch({ sessionId, path: null });
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [shouldPrepareScratch, sessionId]);
  const scratchOfSession = scratch !== null && scratch.sessionId === sessionId ? scratch : null;

  const target = useMemo(
    () =>
      selectExploreMount({
        requestedPath,
        mounts,
        views: views ?? EMPTY_ARRAY,
        fallback,
        projects,
        folder,
        scratchPath: scratchOfSession?.path ?? null,
      }),
    [requestedPath, mounts, views, fallback, projects, folder, scratchOfSession],
  );

  const pick = useCallback(
    ({ mountPath }: PickParams) => {
      if (onPick !== undefined) {
        onPick({ mountPath });
        return;
      }
      setExploreMountPath({ sessionId, mountPath });
    },
    [onPick, sessionId, setExploreMountPath],
  );

  const groups = useMemo(
    () =>
      exploreGroupsOf({
        mounts,
        folders: mounts.length > 0 ? EMPTY_ARRAY : folders,
        currentPath: target.kind === 'mount' || target.kind === 'root' ? target.path : null,
        onSelect: ({ path }) => pick({ mountPath: path }),
      }),
    [folders, mounts, target, pick],
  );

  return {
    target,
    isResolving: shouldPrepareScratch && scratchOfSession === null,
    groups,
    rowCount: mounts.length > 0 ? mounts.length : folders.length,
    pick,
  };
};
