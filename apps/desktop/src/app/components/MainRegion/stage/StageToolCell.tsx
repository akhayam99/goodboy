import { useContext, type CSSProperties } from 'react';
import { DockCellContext, StageToolHostContext } from '@goodboy/ui';
import { dockToolLabelOf } from '../../../hooks/useShellRight/dockToolLabelOf';

type Props = {
  readonly toolKey: string;
  readonly style: CSSProperties;
};

export const StageToolCell = ({ toolKey, style }: Props) => {
  const host = useContext(StageToolHostContext);
  return (
    <div
      data-pane-guest={toolKey}
      role="group"
      aria-label={dockToolLabelOf({ key: toolKey })}
      style={style}
      className="absolute flex min-h-0 min-w-0 flex-col overflow-clip rounded-frame border border-frame-edge bg-drawer"
    >
      <DockCellContext.Provider value={toolKey}>{host}</DockCellContext.Provider>
    </div>
  );
};
