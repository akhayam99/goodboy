import { Suspense, type CSSProperties } from 'react';
import { cn } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { useSessionById } from '../../../../store';
import { focusStageSession } from '../../../../shared/navigation/focusStageSession';
import { CellShortcutContext } from '../../../../shared/keyboard/CellShortcutContext';
import { StageCellNameContext } from '../../../../shared/navigation/StageCellNameContext';
import { PlaceSkeleton } from '../../../../shared/components/PlaceSkeleton';
import { SessionFrame } from '../../SessionRail/SessionFrame';
import { lazyNamed } from '../../../../shared/lib/lazyNamed';

const KeepAliveWorkSurface = lazyNamed({
  load: () => import('../../KeepAliveWorkSurface'),
  pick: ({ KeepAliveWorkSurface }) => KeepAliveWorkSurface,
});

type Props = {
  readonly sessionId: string;
  readonly isFocused: boolean;
  readonly isVisible: boolean;
  readonly isCell: boolean;
  readonly style: CSSProperties | undefined;
  readonly label: string | undefined;
};

export const StageSurface = ({ sessionId, isFocused, isVisible, isCell, style, label }: Props) => {
  const id = brandId<SessionId>({ value: sessionId });
  const session = useSessionById(id);
  if (session === null) {
    return null;
  }
  return (
    <div
      data-pane-cell={isCell ? sessionId : undefined}
      data-pane-focused={isCell && isFocused ? '' : undefined}
      role={isCell ? 'group' : undefined}
      aria-label={isCell ? label : undefined}
      tabIndex={isCell ? -1 : undefined}
      style={style}
      onPointerDownCapture={() => {
        if (isCell && !isFocused) {
          focusStageSession({ sessionId: id });
        }
      }}
      className={cn(
        'absolute',
        !isVisible && 'hidden',
        isVisible && !isCell && 'inset-0',
        isCell && 'overflow-clip rounded-frame border bg-background outline-none',
        isCell && (isFocused ? 'border-focus-ring' : 'border-frame-edge'),
      )}
    >
      <CellShortcutContext.Provider value={isFocused}>
        <StageCellNameContext.Provider value={isCell ? (label ?? null) : null}>
          <SessionFrame session={session} isToolsShown={isFocused}>
            <Suspense
              fallback={<PlaceSkeleton shape="rows" page="overview" label="Loading the session" />}
            >
              <KeepAliveWorkSurface sessionId={id} isActive={isVisible} />
            </Suspense>
          </SessionFrame>
        </StageCellNameContext.Provider>
      </CellShortcutContext.Provider>
    </div>
  );
};
