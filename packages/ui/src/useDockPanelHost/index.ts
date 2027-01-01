import { useEffect, useEffectEvent, useMemo } from 'react';
import type { DockPanelHost } from '../dockPanelHostContext';
import { DOCK_FOCUS_PAGE, type DockGridSpec } from '../dockGridSpec';
import { useIsDockHandedOver } from '../useIsDockHandedOver';

type Params = {
  readonly baseGrid: DockGridSpec | null;
  readonly isYielded: boolean;
  readonly isMaximized: boolean;
};

export const useDockPanelHost = ({ baseGrid, isYielded, isMaximized }: Params): DockPanelHost => {
  const isHandedOver = useIsDockHandedOver({ dockGrid: baseGrid });
  const markPage = useEffectEvent(() => baseGrid?.onFocus({ key: DOCK_FOCUS_PAGE }));
  useEffect(() => {
    if (isHandedOver && document.activeElement?.closest('[data-dock-focus]') == null) {
      markPage();
    }
  }, [isHandedOver]);
  return useMemo(
    () => ({
      bottomKeys: baseGrid?.bottom?.cells.map((cell) => cell.key) ?? [],
      isYielded: isYielded || isMaximized,
      isMaximized,
      isHandedOver,
      onMove: baseGrid?.onMove,
      onMaximize: baseGrid?.onMaximize,
      onRestore: baseGrid?.onRestore,
    }),
    [baseGrid, isYielded, isMaximized, isHandedOver],
  );
};
