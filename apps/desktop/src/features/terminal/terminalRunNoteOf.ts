import type { TerminalRun } from '../../store/slices/terminal/state';
import { RUN_PORT_WAIT_MS } from './terminalRunStepOf';

type Params = {
  readonly run: TerminalRun | undefined;
};

export type TerminalRunNote = {
  readonly text: string;
  readonly lines: ReadonlyArray<string>;
};

export const terminalRunNoteOf = ({ run }: Params): TerminalRunNote | null => {
  if (run === undefined) {
    return null;
  }
  if (run.phase === 'quiet') {
    return {
      text: `${run.scriptName} opened no port in ${RUN_PORT_WAIT_MS / 1000} seconds`,
      lines: [],
    };
  }
  if (run.phase === 'failed') {
    return { text: `${run.scriptName} exited with code ${run.exitCode ?? 1}`, lines: run.tail };
  }
  return null;
};
