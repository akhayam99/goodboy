import { useContext, useState } from 'react';
import { DockCellContext } from '../dockCellContext';
import { DockPanelHostContext } from '../dockPanelHostContext';

export const useIsDockRebuilt = (): boolean => {
  const isInDock = useContext(DockCellContext) !== null;
  const isHandedOver = useContext(DockPanelHostContext)?.isHandedOver === true;
  const [wasRebuilt] = useState(isInDock && isHandedOver);
  return wasRebuilt;
};
