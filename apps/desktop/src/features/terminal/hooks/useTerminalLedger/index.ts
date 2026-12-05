import { useMemo } from 'react';
import { foregroundLabelOf } from '../../foregroundLabelOf';
import { isBusyTerminal } from '../../isBusyTerminal';
import type { TerminalExit } from '../../terminalActivityOf';
import { useTerminalLive } from '../useTerminalLive';

type Params = {
  readonly isEnabled: boolean;
};

export type TerminalLedger = {
  readonly busy: ReadonlySet<string>;
  readonly commands: ReadonlyMap<string, string>;
  readonly exits: ReadonlyMap<string, TerminalExit>;
};

export const useTerminalLedger = ({ isEnabled }: Params): TerminalLedger => {
  const live = useTerminalLive({ isEnabled });
  return useMemo(() => {
    const busyTerminals = live.filter((terminal) => isBusyTerminal({ terminal }));
    return {
      busy: new Set(busyTerminals.map((terminal) => terminal.id)),
      commands: new Map(
        busyTerminals.flatMap((terminal) => {
          const label = foregroundLabelOf({ command: terminal.foregroundCommand ?? '' });
          return label === '' ? [] : [[terminal.id, label] as const];
        }),
      ),
      exits: new Map(
        live.flatMap((terminal) =>
          terminal.lastExitCode == null || isBusyTerminal({ terminal })
            ? []
            : [
                [
                  terminal.id,
                  { code: terminal.lastExitCode, command: terminal.lastExitCommand ?? null },
                ] as const,
              ],
        ),
      ),
    };
  }, [live]);
};
