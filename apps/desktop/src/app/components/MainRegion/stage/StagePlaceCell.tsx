import { useMemo, useState, type CSSProperties } from 'react';
import { PaneActionsContext, usePaneDrag } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { focusStagePlace } from '../../../../shared/navigation/focusStagePlace';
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
  readonly style: CSSProperties;
  readonly label: string;
};

export const StagePlaceCell = ({
  workspaceId,
  placeId,
  isFocused,
  isRinged,
  canClose,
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
  return (
    <div
      data-pane-cell={placeId}
      data-pane-focused={isRinged ? '' : undefined}
      role="group"
      aria-label={label}
      tabIndex={-1}
      style={isHeadOver ? { ...style, cursor: 'grab' } : style}
      onPointerDown={(event) => {
        if (isStageHeadHit({ event })) {
          drag.start({ event, id: placeId, title });
        }
      }}
      onPointerMove={(event) => setIsHeadOver(isStageHeadHit({ event }))}
      onPointerLeave={() => setIsHeadOver(false)}
      onPointerDownCapture={() => {
        if (!isFocused) {
          focusStagePlace({ placeId });
        }
      }}
      className="absolute overflow-clip rounded-frame border border-frame-edge bg-background outline-none data-[pane-focused]:border-focus-ring"
    >
      <StageCellGrip
        workspaceId={workspaceId}
        viewId={placeId}
        title={title}
        isShown={isHeadOver}
        onDragStart={(event) => drag.start({ event, id: placeId, title })}
        onLift={({ element }) => drag.lift({ element, id: placeId, title })}
      />
      <CellFocusProvider isFocused={isFocused}>
        <StageCellNameContext.Provider value={label}>
          <PaneActionsContext.Provider value={actions}>
            <StagePlacePage placeId={placeId} workspaceId={workspaceId} />
          </PaneActionsContext.Provider>
        </StageCellNameContext.Provider>
      </CellFocusProvider>
    </div>
  );
};
