import type { PaneRect } from '@goodboy/ui';
import type { DockGhostPlace } from '@goodboy/ui/drop-marks';
import type { TerminalPanelKey, TerminalPanelSide } from '../../../store/slices/drawer/state';

export type TerminalShellStripTarget = {
  readonly kind: 'strip';
  readonly id: string;
  readonly panelKey: TerminalPanelKey;
  readonly index: number;
  readonly line: PaneRect;
  readonly wash: PaneRect;
  readonly hit: PaneRect;
  readonly words: string;
};

export type TerminalShellEdgeTarget = {
  readonly kind: 'edge';
  readonly id: string;
  readonly side: TerminalPanelSide;
  readonly bar: PaneRect;
  readonly landing: PaneRect;
  readonly places?: ReadonlyArray<DockGhostPlace>;
  readonly hit: PaneRect;
  readonly words: string;
};

export type TerminalShellDropTarget = TerminalShellStripTarget | TerminalShellEdgeTarget;
