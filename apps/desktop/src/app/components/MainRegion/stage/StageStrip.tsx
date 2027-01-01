import { useRef } from 'react';
import { SegmentedTabs, type PaneLeafRect } from '@goodboy/ui';
import { focusShellPanel } from '../../../../shared/shellFocus/focusShellPanel';
import { toolHold } from '../../../../shared/shellFocus/toolHold';
import { focusStageCell } from '../../../../shared/shellFocus/focusStageCell';
import { dockToolIconOf } from '../../../hooks/useShellRight/dockToolIconOf';

type CellParams = {
  readonly cell: PaneLeafRect;
};

type Props = {
  readonly cells: ReadonlyArray<PaneLeafRect>;
  readonly shownId: string;
  readonly nameOf: (params: CellParams) => string;
};

export const StageStrip = ({ cells, shownId, nameOf }: Props) => {
  const isWalking = useRef(false);
  return (
    <div
      onKeyDownCapture={() => {
        isWalking.current = true;
      }}
      onPointerDownCapture={() => {
        isWalking.current = false;
      }}
      data-stage-strip=""
      className="absolute inset-x-0 top-0 flex h-8 items-center [[data-split-drag=move]_&]:invisible"
    >
      <SegmentedTabs
        fill
        ariaLabel="Open on this page"
        value={shownId}
        options={cells.map((cell) => {
          const label = nameOf({ cell });
          const icon = cell.isTool ? dockToolIconOf({ key: cell.id }) : undefined;
          return { value: cell.id, label, tooltip: label, ...(icon === undefined ? {} : { icon }) };
        })}
        onChange={(id) => {
          const cell = cells.find((candidate) => candidate.id === id);
          if (cell?.isTool === true && isWalking.current) {
            toolHold.hold({ key: id });
            focusShellPanel({ key: id });
            return;
          }
          if (cell !== undefined) {
            focusStageCell({ cell });
          }
        }}
      />
    </div>
  );
};
