import { useCallback, useSyncExternalStore } from 'react';
import { terminalLiveFeed } from '../../terminalLiveFeed';
import type { LiveTerminal } from '../../terminal';

type Params = {
  readonly isEnabled: boolean;
};

const NO_LIVE: ReadonlyArray<LiveTerminal> = [];

export const useTerminalLive = ({ isEnabled }: Params): ReadonlyArray<LiveTerminal> => {
  const subscribe = useCallback(
    (listener: () => void) =>
      isEnabled ? terminalLiveFeed.subscribe({ listener }) : () => undefined,
    [isEnabled],
  );
  const live = useSyncExternalStore(subscribe, terminalLiveFeed.read);
  return isEnabled ? live : NO_LIVE;
};
