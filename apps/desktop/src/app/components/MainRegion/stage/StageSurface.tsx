import { Suspense, useState, type CSSProperties } from 'react';
import { cn, usePaneDrag } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { useAppStore, useSessionById } from '../../../../store';
import { focusStageSession } from '../../../../shared/navigation/focusStageSession';
import { CellFocusProvider } from './CellFocusProvider';
import { StageCellNameContext } from '../../../../shared/navigation/StageCellNameContext';
import { PlaceSkeleton } from '../../../../shared/components/PlaceSkeleton';
import { SessionFrame } from '../../SessionRail/SessionFrame';
import { lazyNamed } from '../../../../shared/lib/lazyNamed';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { StageCellGrip } from './StageCellGrip';
import { isStageHeadHit } from './isStageHeadHit';

const KeepAliveWorkSurface = lazyNamed({
  load: () => import('../../KeepAliveWorkSurface'),
  pick: ({ KeepAliveWorkSurface }) => KeepAliveWorkSurface,
});

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: string;
  readonly isInUse: boolean;
  readonly isFocused: boolean;
  readonly isRinged: boolean;
  readonly isQuiet: boolean;
  readonly isVisible: boolean;
  readonly isCell: boolean;
  readonly style: CSSProperties | undefined;
  readonly label: string | undefined;
};

export const StageSurface = ({
  workspaceId,
  sessionId,
  isInUse,
  isFocused,
  isRinged,
  isQuiet,
  isVisible,
  isCell,
  style,
  label,
}: Props) => {
  const id = brandId<SessionId>({ value: sessionId });
  const session = useSessionById(id);
  const drag = usePaneDrag();
  const focusPlace = useAppStore((state) => state.focusStagePlace);
  const [isHeadOver, setIsHeadOver] = useState(false);
  if (session === null) {
    return null;
  }
  const title = sessionTitle({ session });
  return (
    <div
      data-pane-cell={isCell ? sessionId : undefined}
      data-pane-focused={isCell && isRinged ? '' : undefined}
      data-pane-quiet={isQuiet ? '' : undefined}
      role={isCell ? 'group' : undefined}
      aria-label={isCell ? label : undefined}
      tabIndex={isCell ? -1 : undefined}
      style={isCell && isHeadOver ? { ...style, cursor: 'grab' } : style}
      data-pane-solo={!isCell && isVisible ? sessionId : undefined}
      onPointerDown={(event) => {
        if (isCell && isStageHeadHit({ event })) {
          drag.start({ event, id: sessionId, title });
        }
      }}
      onPointerMove={(event) => {
        if (isCell) {
          setIsHeadOver(isStageHeadHit({ event }));
        }
      }}
      onPointerLeave={() => setIsHeadOver(false)}
      onPointerDownCapture={() => {
        if (!isCell || isFocused) {
          return;
        }
        if (isInUse) {
          focusPlace({ placeId: null });
          return;
        }
        focusStageSession({ sessionId: id });
      }}
      className={cn(
        'absolute',
        !isVisible && 'hidden',
        isVisible && !isCell && 'inset-0',
        isQuiet && '[&_h1]:text-muted-foreground',
        isCell &&
          'overflow-clip rounded-frame border border-frame-edge bg-background outline-none data-[pane-focused]:border-focus-ring',
      )}
    >
      {isCell ? (
        <StageCellGrip
          workspaceId={workspaceId}
          viewId={id}
          title={title}
          isShown={isHeadOver}
          onDragStart={(event) => drag.start({ event, id: sessionId, title })}
          onLift={({ element }) => drag.lift({ element, id: sessionId, title })}
        />
      ) : null}
      <CellFocusProvider isFocused={isFocused}>
        <StageCellNameContext.Provider value={isCell ? (label ?? null) : null}>
          <SessionFrame session={session} isToolsShown={isInUse}>
            <Suspense
              fallback={<PlaceSkeleton shape="rows" page="overview" label="Loading the session" />}
            >
              <KeepAliveWorkSurface sessionId={id} isActive={isVisible} />
            </Suspense>
          </SessionFrame>
        </StageCellNameContext.Provider>
      </CellFocusProvider>
    </div>
  );
};
