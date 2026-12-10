import { Suspense, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { PaneDropGhost, PaneSwap, type PaneLayer } from '@goodboy/ui';
import type { Session, SessionId, WorkspaceId } from '@goodboy/types';
import { HomePage } from '../../../features/home/HomePage';
import { useAppStore } from '../../../store';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { onIdle } from '../../../shared/utils/onIdle';
import { PlaceSkeleton } from '../../../shared/components/PlaceSkeleton';
import { selectIsBoardShown } from '../../../shared/navigation/selectIsBoardShown';
import { selectIsHomeShown } from '../../../shared/navigation/selectIsHomeShown';
import { WorkspaceBoard } from '../../../features/workspace/components/StageBoard/WorkspaceBoard';
import { SessionFrame } from '../SessionRail/SessionFrame';
import { HomeTasksFeed } from './HomeTasksFeed';
import { selectStageSessionIds } from '../../../store/slices/shellStage/selectStageSessionIds';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';
import { StageGrid } from './stage/StageGrid';
import { StageNotice } from './stage/StageNotice';
import { useStageDropTarget } from '../../hooks/useStageDropTarget';
import { useStageFollow } from '../../hooks/useStageFollow';

const loadDraftPane = () => import('../../../features/session/components/SessionDraftPane');
const loadWorkSurface = () => import('../KeepAliveWorkSurface');

const SessionDraftPane = lazyNamed({
  load: loadDraftPane,
  pick: ({ SessionDraftPane }) => SessionDraftPane,
});
const KeepAliveWorkSurface = lazyNamed({
  load: loadWorkSurface,
  pick: ({ KeepAliveWorkSurface }) => KeepAliveWorkSurface,
});

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly currentSession: Session | null;
  readonly isDraftShown: boolean;
  readonly renderedIds: ReadonlyArray<SessionId>;
  readonly activeId: SessionId | null;
};

type KeyParams = {
  readonly hasSession: boolean;
  readonly isDraftShown: boolean;
  readonly isHomeShown: boolean;
  readonly isBoardShown: boolean;
};

const activeKeyOf = ({
  hasSession,
  isDraftShown,
  isHomeShown,
  isBoardShown,
}: KeyParams): string => {
  if (hasSession) {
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
          void Promise.all([loadWorkSurface(), loadDraftPane()]);
        },
      }),
    [],
  );
  const isHomeShown = useAppStore((state) => selectIsHomeShown({ state }));
  const isBoardShown = useAppStore((state) => selectIsBoardShown({ state }));
  const rootRef = useRef<HTMLDivElement | null>(null);
  useStageDropTarget({ rootRef });
  useStageFollow();
  const stageTree = useAppStore((state) => selectStageTree({ state }));
  const stageIds = useAppStore(useShallow((state) => selectStageSessionIds({ state })));
  const maximizedId = useAppStore((state) => state.shellStageMaximized[workspaceId] ?? null);
  const isStageShown = stageTree !== null && stageIds.length > 1 && maximizedId !== activeId;
  const [frameSession, setFrameSession] = useState(currentSession);
  if (currentSession !== null && currentSession !== frameSession) {
    setFrameSession(currentSession);
  }
  const activeKey = activeKeyOf({
    hasSession: currentSession !== null,
    isDraftShown,
    isHomeShown,
    isBoardShown,
  });
  const layers: ReadonlyArray<PaneLayer> = [
    { key: 'board', content: <WorkspaceBoard workspaceId={workspaceId} /> },
    { key: 'empty', content: null },
    ...(isStageShown
      ? [
          {
            key: 'session',
            content: (
              <div className="relative flex h-full w-full min-w-0">
                <StageGrid
                  workspaceId={workspaceId}
                  tree={stageTree}
                  focusId={activeId}
                  renderSurface={({ sessionId }) => (
                    <Suspense
                      fallback={
                        <PlaceSkeleton shape="rows" page="overview" label="Loading the session" />
                      }
                    >
                      <KeepAliveWorkSurface sessionId={sessionId} isActive />
                    </Suspense>
                  )}
                />
                <div aria-hidden="true" className="pointer-events-none invisible absolute inset-0">
                  <Suspense fallback={null}>
                    {renderedIds
                      .filter((id) => !stageIds.includes(id))
                      .map((id) => (
                        <KeepAliveWorkSurface key={id} sessionId={id} isActive={false} />
                      ))}
                  </Suspense>
                </div>
              </div>
            ),
          },
        ]
      : frameSession === null
        ? []
        : [
            {
              key: 'session',
              content: (
                <SessionFrame session={frameSession}>
                  <Suspense
                    fallback={
                      <PlaceSkeleton shape="rows" page="overview" label="Loading the session" />
                    }
                  >
                    {renderedIds.map((id) => (
                      <KeepAliveWorkSurface key={id} sessionId={id} isActive={id === activeId} />
                    ))}
                  </Suspense>
                </SessionFrame>
              ),
            },
          ]),
    ...(isHomeShown
      ? [
          {
            key: 'home',
            content: (
              <>
                <HomeTasksFeed workspaceId={workspaceId} />
                <HomePage workspaceId={workspaceId} />
              </>
            ),
          },
        ]
      : []),
    ...(isDraftShown
      ? [
          {
            key: 'draft',
            content: (
              <Suspense fallback={<PlaceSkeleton shape="prose" label="Loading the new session" />}>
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
