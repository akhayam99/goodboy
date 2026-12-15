import { useContext, useEffect } from 'react';
import { DockPanelMenuContext } from '../dockPanelMenuContext';
import type { MenuEntry } from '../components/ContextMenu/menuTypes';

const NO_ENTRIES: ReadonlyArray<MenuEntry> = [];

export const useDockPanelMenuClaim = (): ReadonlyArray<MenuEntry> => {
  const menu = useContext(DockPanelMenuContext);
  const claim = menu?.claim;
  useEffect(() => claim?.(), [claim]);
  return menu?.entries ?? NO_ENTRIES;
};
