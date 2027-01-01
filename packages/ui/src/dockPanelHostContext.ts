import { createContext } from 'react';
import type { DockGridMove } from './dockGridSpec';
import type { DockPanelPlace } from './dockPanelPlace';

type KeyParams = {
  readonly key: string;
};

export type DockPanelHost = {
  readonly isYielded: boolean;
  readonly isMaximized: boolean;
  readonly isHandedOver: boolean;
  readonly placesOf: ((params: KeyParams) => ReadonlyArray<DockPanelPlace>) | undefined;
  readonly onMove: ((params: DockGridMove) => void | Promise<boolean>) | undefined;
  readonly onMaximize: ((params: KeyParams) => void) | undefined;
  readonly onRestore: (() => void) | undefined;
};

export const DockPanelHostContext = createContext<DockPanelHost | null>(null);
