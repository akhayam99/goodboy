import { useContext, type CSSProperties } from 'react';
import { DockCellContext, DockDragContext, StageToolHostContext } from '@goodboy/ui';
import { dockToolLabelOf } from '../../../hooks/useShellRight/dockToolLabelOf';
import { useStageGuestDrag } from '../../../hooks/useStageGuestDrag';

type Props = {
  readonly toolKey: string;
  readonly style: CSSProperties;
};

export const StageToolCell = ({ toolKey, style }: Props) => {
  const host = useContext(StageToolHostContext);
  const drag = useStageGuestDrag({ toolKey });
  return (
    <div
      data-pane-guest={toolKey}
      role="group"
      aria-label={dockToolLabelOf({ key: toolKey })}
      style={style}
      className="absolute flex min-h-0 min-w-0 flex-col overflow-clip rounded-frame border border-frame-edge bg-drawer"
    >
      <DockCellContext.Provider value={toolKey}>
        <DockDragContext.Provider value={drag}>{host}</DockDragContext.Provider>
      </DockCellContext.Provider>
    </div>
  );
};
