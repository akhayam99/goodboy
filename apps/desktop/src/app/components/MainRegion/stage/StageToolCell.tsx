import { useContext, useMemo, type CSSProperties } from 'react';
import {
  cn,
  DockCellContext,
  DockDragContext,
  DockPanelHostContext,
  StageToolHostContext,
} from '@goodboy/ui';
import { dockToolLabelOf } from '../../../../features/session/toolPlaces/dockToolLabelOf';
import { focusShellPanel } from '../../../../shared/shellFocus/focusShellPanel';
import { useStageGuestDrag } from '../../../hooks/useStageGuestDrag';

type Props = {
  readonly toolKey: string;
  readonly isFocused: boolean;
  readonly isMaximized: boolean;
  readonly style: CSSProperties;
};

export const StageToolCell = ({ toolKey, isFocused, isMaximized, style }: Props) => {
  const host = useContext(StageToolHostContext);
  const drag = useStageGuestDrag({ toolKey });
  const panel = useContext(DockPanelHostContext);
  const cellPanel = useMemo(
    () => (panel === null ? null : { ...panel, isMaximized, isYielded: isMaximized }),
    [panel, isMaximized],
  );
  const focus = (): void => focusShellPanel({ key: toolKey });
  return (
    <div
      data-pane-guest={toolKey}
      data-dock-focus={toolKey}
      data-panel-focused={isFocused ? '' : undefined}
      tabIndex={-1}
      role="group"
      aria-label={dockToolLabelOf({ key: toolKey })}
      onFocusCapture={focus}
      onPointerDownCapture={focus}
      style={style}
      className={cn(
        'absolute flex min-h-0 min-w-0 flex-col overflow-clip rounded-frame border bg-drawer outline-none',
        isFocused ? 'border-focus-ring' : 'border-frame-edge',
      )}
    >
      <DockPanelHostContext.Provider value={cellPanel}>
        <DockCellContext.Provider value={toolKey}>
          <DockDragContext.Provider value={isMaximized ? null : drag}>
            {host}
          </DockDragContext.Provider>
        </DockCellContext.Provider>
      </DockPanelHostContext.Provider>
    </div>
  );
};
