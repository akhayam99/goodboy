import { useContext, useState } from 'react';
import { DockCellContext } from '../dockCellContext';
import { DockPanelHostContext } from '../dockPanelHostContext';
import { DockRebuiltContext } from '../dockRebuiltContext';

export const useIsDockRebuilt = (): boolean => {
  const isInDock = useContext(DockCellContext) !== null;
  const isHandedOver = useContext(DockPanelHostContext)?.isHandedOver === true;
  const heldRef = useContext(DockRebuiltContext);
  const [wasRebuilt] = useState(() => isInDock && (isHandedOver || heldRef?.current === true));
  return wasRebuilt;
};
