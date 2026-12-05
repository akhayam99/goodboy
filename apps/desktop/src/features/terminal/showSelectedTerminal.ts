import { useAppStore } from '../../store';
import type { TerminalSelectParams } from './hooks/useTerminalStudioModel';
import { showTerminalTab } from './showTerminalTab';

export const showSelectedTerminal = ({ id }: TerminalSelectParams): void => {
  if (id === null) {
    return;
  }
  const tab = Object.values(useAppStore.getState().terminalTabs)
    .flat()
    .find((candidate) => candidate.id === id);
  if (tab !== undefined) {
    showTerminalTab({ tab });
  }
};
