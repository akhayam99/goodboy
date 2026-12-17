import type { TerminalTab } from '../../../shared/types/terminal';
import type { TerminalPanelKey } from '../../../store/slices/drawer/state';
import type { TerminalShellDropTarget } from './terminalShellDropTarget';
import type { TerminalShellPane } from './terminalShellGeometryOf';

export type TerminalShellDragView = {
  readonly tab: TerminalTab;
  readonly panelKey: TerminalPanelKey;
  readonly x: number;
  readonly y: number;
  readonly isTorn: boolean;
  readonly isKeyboard: boolean;
  readonly isPreview: boolean;
  readonly targets: ReadonlyArray<TerminalShellDropTarget>;
  readonly panes: ReadonlyArray<TerminalShellPane>;
  readonly hover: TerminalShellDropTarget | null;
};

type Listener = () => void;

type SetParams = {
  readonly view: TerminalShellDragView | null;
};

type ListenParams = {
  readonly listener: Listener;
};

let current: TerminalShellDragView | null = null;

const listeners = new Set<Listener>();

export const terminalShellDragStore = {
  get: (): TerminalShellDragView | null => current,
  set: ({ view }: SetParams): void => {
    current = view;
    listeners.forEach((listener) => listener());
  },
  subscribe: ({ listener }: ListenParams): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
