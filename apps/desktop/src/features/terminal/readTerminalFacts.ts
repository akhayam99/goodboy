import { readTerminalTail } from '../../shared/components/GenericTerminalPanel/terminalText';
import { isBusyTerminal } from './isBusyTerminal';
import { snapshotTextOf } from './snapshotTextOf';
import { invokeTerminalListLive, invokeTerminalSnapshot } from './terminal';
import type { TerminalFact } from './terminalFact';

type Params = {
  readonly terminalIds: ReadonlyArray<string>;
};

type Scrollback = {
  readonly text: string | null;
  readonly offset: number | null;
};

type IdParams = {
  readonly terminalId: string;
};

const MAX_TABS = 12;

const NO_SCROLLBACK: Scrollback = { text: null, offset: null };

const scrollbackOf = async ({ terminalId }: IdParams): Promise<Scrollback> => {
  try {
    const snapshot = await invokeTerminalSnapshot(terminalId);
    const shown = readTerminalTail({ terminalId });
    return { text: shown ?? snapshotTextOf({ data: snapshot.data }), offset: snapshot.offset };
  } catch {
    return NO_SCROLLBACK;
  }
};

export const readTerminalFacts = async ({
  terminalIds,
}: Params): Promise<ReadonlyArray<TerminalFact>> => {
  const live = await invokeTerminalListLive();
  const wanted = terminalIds.slice(0, MAX_TABS);
  const scrollbacks = await Promise.all(wanted.map((terminalId) => scrollbackOf({ terminalId })));
  return wanted.flatMap((terminalId, index) => {
    const terminal = live.find((candidate) => candidate.id === terminalId);
    if (terminal === undefined) {
      return [];
    }
    const scrollback = scrollbacks[index] ?? NO_SCROLLBACK;
    return [
      {
        terminalId,
        isBusy:
          terminal.pid === null || terminal.foregroundPid === null
            ? null
            : isBusyTerminal({ terminal }),
        isSecretInput: terminal.isSecretInput ?? null,
        text: scrollback.text,
        offset: scrollback.offset,
      },
    ];
  });
};
