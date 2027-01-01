import { createContext } from 'react';
import type { DockGridMove } from './dockGridSpec';

type KeyParams = {
  readonly key: string;
};

export type DockPanelHost = {
  readonly bottomKeys: ReadonlyArray<string>;
  readonly isYielded: boolean;
  readonly isMaximized: boolean;
  readonly isHandedOver: boolean;
  readonly onMove: ((params: DockGridMove) => void | Promise<boolean>) | undefined;
  readonly onMaximize: ((params: KeyParams) => void) | undefined;
  readonly onRestore: (() => void) | undefined;
};

export const DockPanelHostContext = createContext<DockPanelHost | null>(null);
