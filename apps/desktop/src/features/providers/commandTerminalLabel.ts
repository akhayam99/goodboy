import type { DetectedTerminal } from '../../shared/lib/terminalApp';
import { systemTerminalName } from '../../shared/platform/systemTerminalName';

type Params = {
  readonly saved: string | undefined;
  readonly detected: ReadonlyArray<DetectedTerminal>;
};

export const commandTerminalLabel = ({ saved, detected }: Params): string => {
  const chosen = detected.find((terminal) => terminal.id === saved && terminal.canRunCommand);
  return chosen?.label ?? systemTerminalName();
};
