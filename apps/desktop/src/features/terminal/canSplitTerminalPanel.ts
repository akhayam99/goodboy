import { TERMINAL_PANEL_KEYS } from '../../store/slices/drawer/state';

type Params = {
  readonly panelCount: number;
  readonly shellCount: number;
};

export const canSplitTerminalPanel = ({ panelCount, shellCount }: Params): boolean =>
  panelCount < TERMINAL_PANEL_KEYS.length && shellCount > 1;
