import { readTerminalTail } from '../../../../../shared/components/GenericTerminalPanel/terminalText';
import type { AppStore } from '../../../../../store/store';
import { notAvailableOf } from './notAvailableOf';
import { tailReadOf } from './tailReadOf';
import { UNTRUSTED_CAPS } from './untrustedCaps';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly state: Pick<AppStore, 'terminalSelection'>;
  readonly terminalId: string | null;
};

const SOURCE = 'terminal';

export const lookTerminal = ({ state, terminalId }: Params): UntrustedRead => {
  const id = terminalId ?? state.terminalSelection?.terminalId ?? null;
  if (id === null) {
    return notAvailableOf({ source: SOURCE, reason: 'No terminal tab is open.' });
  }
  const scrollback = readTerminalTail({ terminalId: id });
  if (scrollback === null) {
    return notAvailableOf({ source: SOURCE, reason: "That terminal isn't on screen." });
  }
  const tail = tailReadOf({ text: scrollback, lineCount: UNTRUSTED_CAPS.terminalLines });
  return {
    text: tail.text,
    source: SOURCE,
    isTruncated: tail.isTruncated,
    concluded: `Terminal: last ${tail.lineCount} lines`,
  };
};
