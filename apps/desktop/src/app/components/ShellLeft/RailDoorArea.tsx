import { useState, type ReactNode } from 'react';
import { ContextMenu, usePaneDrag, type MenuPoint } from '@goodboy/ui';
import { PanelRight } from '@goodboy/ui/icons';
import { openViewBeside } from '../../../shared/navigation/openViewBeside';
import { selectStageViewIds } from '../../../shared/navigation/selectStageViewIds';
import { stageViewKeyOf } from '../../../shared/navigation/stageViewKeyOf';
import { useAppStore } from '../../../store';
import type { StagePlaceId } from '../../../store/slices/shellStage/stagePlaceIds';

type Props = {
  readonly placeId: StagePlaceId;
  readonly title: string;
  readonly children: ReactNode;
};

export const RailDoorArea = ({ placeId, title, children }: Props) => {
  const drag = usePaneDrag();
  const [point, setPoint] = useState<MenuPoint | null>(null);
  const canOpenBeside = useAppStore((state) => {
    const key = stageViewKeyOf({ state });
    return key !== null && key !== placeId && !selectStageViewIds({ state }).includes(placeId);
  });
  const openBeside = (): void => void openViewBeside({ viewId: placeId });
  return (
    <div
      className="flex w-full shrink-0"
      onPointerDown={(event) => drag.start({ event, id: placeId, title })}
      onClickCapture={(event) => {
        if (event.altKey && canOpenBeside) {
          event.preventDefault();
          event.stopPropagation();
          openBeside();
        }
      }}
      onContextMenu={(event) => {
        if (canOpenBeside) {
          event.preventDefault();
          setPoint({ x: event.clientX, y: event.clientY });
        }
      }}
    >
      {children}
      {point === null ? null : (
        <ContextMenu
          label={title}
          point={point}
          entries={[
            {
              kind: 'item',
              key: 'place.openBeside',
              label: 'Open beside',
              icon: PanelRight,
              onSelect: openBeside,
            },
          ]}
          onClose={() => setPoint(null)}
        />
      )}
    </div>
  );
};
