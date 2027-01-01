import { useMemo, useState, type CSSProperties } from 'react';
import { cn, PaneActionsContext, usePaneDrag } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { focusStagePlace } from '../../../../shared/navigation/focusStagePlace';
import { StageCellCloseContext } from '../../../../shared/navigation/StageCellCloseContext';
import { StagePlaceClose } from './StagePlaceClose';
import { StageCellNameContext } from '../../../../shared/navigation/StageCellNameContext';
import { stagePlaceTitleOf } from '../../../../shared/navigation/stagePlaceTitleOf';
import type { StagePlaceId } from '../../../../store/slices/shellStage/stagePlaceIds';
import { CellFocusProvider } from './CellFocusProvider';
import { isStageHeadHit } from './isStageHeadHit';
import { StageCellGrip } from './StageCellGrip';
import { StagePlaceActions } from './StagePlaceActions';
import { StagePlacePage } from './StagePlacePage';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly placeId: StagePlaceId;
  readonly isFocused: boolean;
  readonly isRinged: boolean;
  readonly canClose: boolean;
  readonly isCell: boolean;
  readonly isVisible: boolean;
  readonly style: CSSProperties | undefined;
  readonly label: string;
};

export const StagePlaceCell = ({
  workspaceId,
  placeId,
  isFocused,
  isRinged,
  canClose,
  isCell,
  isVisible,
  style,
  label,
}: Props) => {
  const drag = usePaneDrag();
  const [isHeadOver, setIsHeadOver] = useState(false);
  const title = stagePlaceTitleOf({ placeId });
  const actions = useMemo(
    () => <StagePlaceActions placeId={placeId} canClose={canClose} />,
    [placeId, canClose],
  );
  const closer = useMemo(
    () => (canClose ? <StagePlaceClose placeId={placeId} /> : null),
    [placeId, canClose],
  );
  return (
    <div
      data-pane-cell={isCell ? placeId : undefined}
      data-pane-solo={isCell ? undefined : placeId}
      data-pane-focused={isCell && isRinged ? '' : undefined}
      role={isCell ? 'group' : undefined}
      aria-label={isCell ? label : undefined}
      tabIndex={isCell ? -1 : undefined}
      style={isCell && isHeadOver ? { ...style, cursor: 'grab' } : style}
      onPointerDown={(event) => {
        if (isCell && isStageHeadHit({ event })) {
          drag.start({ event, id: placeId, title });
        }
      }}
      onPointerMove={(event) => setIsHeadOver(isCell && isStageHeadHit({ event }))}
      onPointerLeave={() => setIsHeadOver(false)}
      onPointerDownCapture={() => {
        if (isCell && !isFocused) {
          focusStagePlace({ placeId });
        }
      }}
      className={cn(
        'absolute',
        !isVisible && 'hidden',
        isCell
          ? 'overflow-clip rounded-frame border border-frame-edge bg-background outline-none data-[pane-focused]:border-focus-ring'
          : 'inset-0',
      )}
    >
      {isCell ? (
        <StageCellGrip
          workspaceId={workspaceId}
          viewId={placeId}
          title={title}
          isShown={isHeadOver}
          onDragStart={(event) => drag.start({ event, id: placeId, title })}
          onLift={({ element }) => drag.lift({ element, id: placeId, title })}
        />
      ) : null}
      <CellFocusProvider isFocused={isFocused}>
        <StageCellNameContext.Provider value={isCell ? label : null}>
          <StageCellCloseContext.Provider value={closer}>
            <PaneActionsContext.Provider value={isCell ? actions : null}>
              <StagePlacePage
                placeId={placeId}
                workspaceId={workspaceId}
                isBoxed={isCell}
                canLeave={!canClose}
              />
            </PaneActionsContext.Provider>
          </StageCellCloseContext.Provider>
        </StageCellNameContext.Provider>
      </CellFocusProvider>
    </div>
  );
};
