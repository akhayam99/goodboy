import { createContext } from 'react';
import type { MenuEntry } from './components/ContextMenu/menuTypes';

export type DockPanelMenu = {
  readonly entries: ReadonlyArray<MenuEntry>;
  readonly claim: () => () => void;
};

export const DockPanelMenuContext = createContext<DockPanelMenu | null>(null);
