import type { TerminalTab, TerminalTabId } from '../../shared/types/terminal';
import type { TerminalPanelKey, TerminalPanelSide } from '../../store/slices/drawer/state';
import { canSplitTerminalPanel } from './canSplitTerminalPanel';
import { moveTerminalShell } from './shellDrag/moveTerminalShell';

type Params = {
  readonly tab: TerminalTab;
  readonly panelKey: TerminalPanelKey;
  readonly panelCount: number;
  readonly shellCount: number;
  readonly known: ReadonlyArray<TerminalTabId>;
};

type SplitParams = {
  readonly side: TerminalPanelSide;
};

export type TerminalSplit = {
  readonly onSplit: (params: SplitParams) => void;
};

export const terminalSplitOf = ({
  tab,
  panelKey,
  panelCount,
  shellCount,
  known,
}: Params): TerminalSplit | null =>
  canSplitTerminalPanel({ panelCount, shellCount })
    ? {
        onSplit: ({ side }) =>
          void moveTerminalShell({ tab, from: panelKey, move: { kind: 'split', side }, known }),
      }
    : null;
