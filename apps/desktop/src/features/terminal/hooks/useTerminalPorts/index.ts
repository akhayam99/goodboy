import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { useMonitorPolling } from '../../../../shared/hooks/useMonitorPolling';
import { useTerminalLive } from '../useTerminalLive';
import { portsOfProcessTree } from '../../../monitoring/portsOfProcessTree';

type Params = {
  readonly isEnabled: boolean;
};

const NO_PORTS: ReadonlyMap<string, ReadonlyArray<number>> = new Map();

export const useTerminalPorts = ({
  isEnabled,
}: Params): ReadonlyMap<string, ReadonlyArray<number>> => {
  useMonitorPolling({ isEnabled });
  const snapshot = useAppStore((state) => state.monitorSnapshot);
  const live = useTerminalLive({ isEnabled });

  return useMemo(() => {
    if (snapshot === null || live.length === 0) {
      return NO_PORTS;
    }
    const byTerminal = new Map<string, ReadonlyArray<number>>();
    for (const terminal of live) {
      if (terminal.pid === null) {
        continue;
      }
      const ports = portsOfProcessTree({ snapshot, rootPid: terminal.pid });
      if (ports.length > 0) {
        byTerminal.set(terminal.id, ports);
      }
    }
    return byTerminal;
  }, [snapshot, live]);
};
