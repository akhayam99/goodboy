import { TERMINAL_PANEL_KEYS } from '../state';

type Params = {
  readonly key: string;
};

export const isExtraTerminalPanelKey = ({ key }: Params): boolean =>
  key !== 'terminal' && TERMINAL_PANEL_KEYS.some((known) => known === key);
