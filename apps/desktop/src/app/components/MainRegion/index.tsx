import { Suspense, useEffect, useState } from 'react';
import { PaneSwap, type PaneLayer } from '@goodboy/ui';
import type { Session, SessionId, WorkspaceId } from '@goodboy/types';
import { HomePage } from '../../../features/home/HomePage';
import { useAppStore } from '../../../store';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { waitForIdle } from '../../../store/slices/search-index/scheduleIdle';
import { selectIsHomeShown } from '../../../shared/navigation/selectIsHomeShown';
import { WorkspaceBoard } from '../../../features/workspace/components/StageBoard/WorkspaceBoard';
import { SessionFrame } from '../SessionRail/SessionFrame';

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
};

const activeKeyOf = ({ hasSession, isDraftShown, isHomeShown }: KeyParams): string => {
  if (hasSession) {
    return 'session';
  }
  if (isDraftShown) {
    return 'draft';
  }
  return isHomeShown ? 'home' : 'board';
};

export const MainRegion = ({
  workspaceId,
  currentSession,
  isDraftShown,
  renderedIds,
  activeId,
}: Props) => {
  useEffect(() => {
    void waitForIdle().then(() => Promise.all([loadWorkSurface(), loadDraftPane()]));
  }, []);
  const isHomeShown = useAppStore((state) => selectIsHomeShown({ state }));
  const [frameSession, setFrameSession] = useState(currentSession);
  if (currentSession !== null && currentSession !== frameSession) {
    setFrameSession(currentSession);
  }
  const activeKey = activeKeyOf({ hasSession: currentSession !== null, isDraftShown, isHomeShown });
  const layers: ReadonlyArray<PaneLayer> = [
    { key: 'board', content: <WorkspaceBoard workspaceId={workspaceId} /> },
    ...(frameSession === null
      ? []
      : [
          {
            key: 'session',
            content: (
              <SessionFrame session={frameSession}>
                <Suspense fallback={null}>
                  {renderedIds.map((id) => (
                    <KeepAliveWorkSurface key={id} sessionId={id} isActive={id === activeId} />
                  ))}
                </Suspense>
              </SessionFrame>
            ),
          },
        ]),
    ...(isHomeShown ? [{ key: 'home', content: <HomePage workspaceId={workspaceId} /> }] : []),
    ...(isDraftShown
      ? [
          {
            key: 'draft',
            content: (
              <Suspense fallback={null}>
                <SessionDraftPane workspaceId={workspaceId} />
              </Suspense>
            ),
          },
        ]
      : []),
  ];
  return <PaneSwap activeKey={activeKey} layers={layers} />;
};
