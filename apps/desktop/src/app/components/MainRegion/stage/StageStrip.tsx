import { SegmentedTabs, type PaneLeafRect } from '@goodboy/ui';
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

export const StageStrip = ({ cells, shownId, nameOf }: Props) => (
  <div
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
        if (cell !== undefined) {
          focusStageCell({ cell });
        }
      }}
    />
  </div>
);
