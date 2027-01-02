import type { ReactNode } from 'react';
import { usePaneDrag } from '@goodboy/ui';
import { useObjectMenuTrigger } from '../../../features/actions/useObjectMenuTrigger';
import { openViewBeside } from '../../../shared/navigation/openViewBeside';
import { selectCanOpenPlaceBeside } from '../../../shared/navigation/selectCanOpenPlaceBeside';
import { useAppStore } from '../../../store';
import type { StagePlaceId } from '../../../store/slices/shellStage/stagePlaceIds';

type Props = {
  readonly placeId: StagePlaceId;
  readonly title: string;
  readonly children: ReactNode;
};

export const RailDoorArea = ({ placeId, title, children }: Props) => {
  const drag = usePaneDrag();
  const canOpenBeside = useAppStore((state) => selectCanOpenPlaceBeside({ state, placeId }));
  const menu = useObjectMenuTrigger({
    target: canOpenBeside ? { kind: 'stagePlace', placeId } : null,
  });
  return (
    <div
      className="flex w-full shrink-0"
      onPointerDown={(event) => drag.start({ event, id: placeId, title })}
      onClickCapture={(event) => {
        if (event.altKey && canOpenBeside) {
          event.preventDefault();
          event.stopPropagation();
          void openViewBeside({ viewId: placeId });
        }
      }}
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
    >
      {children}
    </div>
  );
};
