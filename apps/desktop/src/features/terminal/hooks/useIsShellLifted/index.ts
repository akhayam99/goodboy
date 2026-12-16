import { useSyncExternalStore } from 'react';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { terminalShellDragStore } from '../../shellDrag/terminalShellDragStore';

type Params = {
  readonly id: TerminalTabId;
};

export const useIsShellLifted = ({ id }: Params): boolean =>
  useSyncExternalStore(
    (listener) => terminalShellDragStore.subscribe({ listener }),
    () => terminalShellDragStore.get()?.tab.id === id,
  );
