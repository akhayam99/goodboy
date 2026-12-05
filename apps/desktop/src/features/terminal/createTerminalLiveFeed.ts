import { READ_FAILED } from '../../store/slices/notifications/errorRecovery';
import { startPoll } from '../../shared/lib/usePoll/startPoll';
import { useAppStore } from '../../store';
import { createLatestOnly } from '../../store/runtime/state-writes/latestOnly';
import type { LiveTerminal } from './terminal';

const LIVE_KEY = 'terminal-live';

type Params = {
  readonly request: () => Promise<ReadonlyArray<LiveTerminal>>;
  readonly everyMs: number;
};

type SubscribeParams = {
  readonly listener: () => void;
};

export type TerminalLiveFeed = {
  readonly subscribe: (params: SubscribeParams) => () => void;
  readonly read: () => ReadonlyArray<LiveTerminal>;
};

const NO_LIVE: ReadonlyArray<LiveTerminal> = [];

export const createTerminalLiveFeed = ({ request, everyMs }: Params): TerminalLiveFeed => {
  const listeners = new Set<() => void>();
  const latest = createLatestOnly();
  let live = NO_LIVE;
  let stop: (() => void) | null = null;
  let hasReported = false;

  const read = async (): Promise<void> => {
    const claim = latest.claim({ key: LIVE_KEY });
    try {
      const next = await request();
      if (!claim.isCurrent()) {
        return;
      }
      if (!Array.isArray(next)) {
        throw new Error('terminal_list_live did not answer a list');
      }
      live = next;
      listeners.forEach((listener) => listener());
    } catch (error) {
      if (!claim.isCurrent() || hasReported) {
        return;
      }
      hasReported = true;
      void useAppStore.getState().reportError({
        recovery: READ_FAILED,
        title: "Couldn't read which terminals are running",
        error,
        severity: 'warning',
      });
    }
  };

  const poll = (): void => {
    void read();
  };

  const subscribe = ({ listener }: SubscribeParams): (() => void) => {
    listeners.add(listener);
    if (listeners.size === 1) {
      hasReported = false;
      stop = startPoll({ run: poll, everyMs, gate: 'visible', isImmediate: true });
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size > 0 || stop === null) {
        return;
      }
      stop();
      stop = null;
      latest.cancel({ key: LIVE_KEY });
      live = NO_LIVE;
    };
  };

  return { subscribe, read: () => live };
};
