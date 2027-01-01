import { Suspense, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { PaneDropGhost, PaneSwap, type PaneLayer } from '@goodboy/ui';
import type { Session, SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { onIdle } from '../../../shared/utils/onIdle';
import { PlaceSkeleton } from '../../../shared/components/PlaceSkeleton';
import { selectIsBoardShown } from '../../../shared/navigation/selectIsBoardShown';
import { selectIsHomeShown } from '../../../shared/navigation/selectIsHomeShown';
import { openDestination } from '../../../shared/navigation/openDestination';
import { selectIsGridShown } from '../../../shared/navigation/selectIsGridShown';
import { selectStageViewIds } from '../../../shared/navigation/selectStageViewIds';
import { stagePlaceOfStudio } from '../../../store/slices/shellStage/stagePlaceOfStudio';
import type { StagePlaceId } from '../../../store/slices/shellStage/stagePlaceIds';
import { selectStageSessionIds } from '../../../shared/navigation/selectStageSessionIds';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { PanelBoundary } from '../PanelBoundary';
import { LazyWorkspaceBoard } from './LazyWorkspaceBoard';
import { StageNotice } from './stage/StageNotice';
import { useStageDropTarget } from '../../hooks/useStageDropTarget';
import { useStageFollow } from '../../hooks/useStageFollow';
import { useStageMaximizeReset } from '../../hooks/useStageMaximizeReset';

const loadDraftPane = () => import('../../../features/session/components/SessionDraftPane');
const loadWorkSurface = () => import('../KeepAliveWorkSurface');
const loadHomePage = () => import('../../../features/home/HomePage');

const loadStageSurfaces = () => import('./stage/StageSurfaces');

const openHome = () => openDestination({ id: 'home' });

const HomePage = lazyNamed({
  load: loadHomePage,
  pick: ({ HomePage }) => HomePage,
});

const StageSurfaces = lazyNamed({
  load: loadStageSurfaces,
  pick: ({ StageSurfaces }) => StageSurfaces,
});
const SessionDraftPane = lazyNamed({
  load: loadDraftPane,
  pick: ({ SessionDraftPane }) => SessionDraftPane,
});

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly currentSession: Session | null;
  readonly isDraftShown: boolean;
  readonly renderedIds: ReadonlyArray<SessionId>;
  readonly activeId: SessionId | null;
};

type KeyParams = {
  readonly isStage: boolean;
  readonly isDraftShown: boolean;
  readonly isHomeShown: boolean;
  readonly isBoardShown: boolean;
};

const activeKeyOf = ({ isStage, isDraftShown, isHomeShown, isBoardShown }: KeyParams): string => {
  if (isStage) {
    return 'session';
  }
  if (isDraftShown) {
    return 'draft';
  }
  if (isBoardShown) {
    return 'board';
  }
  return isHomeShown ? 'home' : 'empty';
};

export const MainRegion = ({
  workspaceId,
  currentSession,
  isDraftShown,
  renderedIds,
  activeId,
}: Props) => {
  useEffect(
    () =>
      onIdle({
        run: () => {
          void Promise.all([loadStageSurfaces(), loadWorkSurface(), loadDraftPane()]);
        },
      }),
    [],
  );
  const isHomeShown = useAppStore((state) => selectIsHomeShown({ state }));
  const isBoardShown = useAppStore((state) => selectIsBoardShown({ state }));
  const rootRef = useRef<HTMLDivElement | null>(null);
  useStageDropTarget({ rootRef });
  useStageFollow();
  useStageMaximizeReset();
  const stageTree = useAppStore((state) => selectStageViewTree({ state }));
  const stageIds = useAppStore(useShallow((state) => selectStageSessionIds({ state })));
  const maximizedId = useAppStore((state) => state.shellStageMaximized[workspaceId] ?? null);
  const isStageShown = useAppStore(
    (state) => selectIsGridShown({ state }) && (maximizedId === null || maximizedId !== activeId),
  );
  const soloPlace = useAppStore((state) =>
    stagePlaceOfStudio({ kind: state.appStudio?.kind ?? null }),
  );
  const isBoardInCell = useAppStore(
    (state) => isStageShown && selectStageViewIds({ state }).includes('@board'),
  );
  const surfaceIds = Array.from(new Set([...renderedIds, ...stageIds]));
  const [frameSession, setFrameSession] = useState(currentSession);
  if (currentSession !== null && currentSession !== frameSession) {
    setFrameSession(currentSession);
  }
  const activeKey = activeKeyOf({
    isStage: currentSession !== null || isStageShown || soloPlace !== null,
    isDraftShown,
    isHomeShown,
    isBoardShown,
  });
  const layers: ReadonlyArray<PaneLayer> = [
    ...(isBoardInCell
      ? []
      : [
          {
            key: 'board',
            content: (
              <PanelBoundary leaveLabel="Open home" onLeave={openHome}>
                <div
                  className="h-full w-full"
                  {...(activeKey === 'board' && {
                    'data-stage-surfaces': '',
                    'data-pane-solo': '@board' satisfies StagePlaceId,
                  })}
                >
                  <LazyWorkspaceBoard workspaceId={workspaceId} />
                </div>
              </PanelBoundary>
            ),
          },
        ]),
    { key: 'empty', content: null },
    ...(frameSession === null && !isStageShown && soloPlace === null
      ? []
      : [
          {
            key: 'session',
            content: (
              <Suspense
                fallback={
                  <PlaceSkeleton shape="rows" page="overview" label="Loading the session" />
                }
              >
                <StageSurfaces
                  workspaceId={workspaceId}
                  tree={isStageShown ? stageTree : null}
                  activeId={activeId}
                  ids={surfaceIds}
                  soloPlace={isStageShown ? null : soloPlace}
                />
              </Suspense>
            ),
          },
        ]),
    ...(isHomeShown
      ? [
          {
            key: 'home',
            content: (
              <Suspense fallback={<PlaceSkeleton shape="cards" page="home" label="Loading Home" />}>
                <HomePage workspaceId={workspaceId} />
              </Suspense>
            ),
          },
        ]
      : []),
    ...(isDraftShown
      ? [
          {
            key: 'draft',
            content: (
              <Suspense
                fallback={
                  <PlaceSkeleton shape="prose" page="overview" label="Loading the new session" />
                }
              >
                <SessionDraftPane workspaceId={workspaceId} />
              </Suspense>
            ),
          },
        ]
      : []),
  ];
  return (
    <div ref={rootRef} data-main-stage="" className="relative h-full w-full min-h-0 min-w-0">
      <PaneSwap activeKey={activeKey} layers={layers} />
      <StageNotice workspaceId={workspaceId} />
      <PaneDropGhost />
    </div>
  );
};
