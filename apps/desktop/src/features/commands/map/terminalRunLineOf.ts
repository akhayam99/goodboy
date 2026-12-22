import { runnableOfSaved } from '../../scripts/runnableOfSaved';
import type { FoundTerminalRunTarget } from './terminalRunTargetOf';

type Params = {
  readonly target: FoundTerminalRunTarget;
};

export const terminalRunLineOf = ({ target }: Params): string =>
  target.saved === null ? target.line : runnableOfSaved({ script: target.saved }).invocation;
