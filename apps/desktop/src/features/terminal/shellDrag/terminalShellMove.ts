import type { TerminalPanelKey, TerminalPanelSide } from '../../../store/slices/drawer/state';

export type TerminalShellMove =
  | { readonly kind: 'split'; readonly side: TerminalPanelSide }
  | { readonly kind: 'join'; readonly panelKey: TerminalPanelKey; readonly index: number };
