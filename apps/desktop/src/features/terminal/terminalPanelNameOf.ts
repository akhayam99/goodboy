import type { TerminalPanelKey } from '../../store/slices/drawer/state';

type Params = {
  readonly key: TerminalPanelKey;
};

const SUFFIXES: Readonly<Record<TerminalPanelKey, string>> = {
  terminal: '',
  'terminal:2': ' 2',
  'terminal:3': ' 3',
};

export const terminalPanelNameOf = ({ key }: Params): string => `Terminal${SUFFIXES[key]}`;
