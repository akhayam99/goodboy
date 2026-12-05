import type { MonitorListener } from '@goodboy/core/monitoring';
import type { TerminalRun } from '../../store/slices/terminal/state';
import type { TerminalExit } from './terminalActivityOf';

export const RUN_PORT_WAIT_MS = 30_000;

type Params = {
  readonly run: TerminalRun;
  readonly listeners: ReadonlyArray<MonitorListener>;
  readonly exit: TerminalExit | undefined;
  readonly now: number;
};

export type TerminalRunStep =
  | { readonly kind: 'wait' }
  | { readonly kind: 'open'; readonly listener: MonitorListener }
  | { readonly kind: 'quiet' }
  | { readonly kind: 'failed'; readonly code: number }
  | { readonly kind: 'done' };

export const terminalRunStepOf = ({ run, listeners, exit, now }: Params): TerminalRunStep => {
  if (run.phase !== 'waiting') {
    return { kind: 'wait' };
  }
  const first = listeners[0];
  if (first !== undefined) {
    return { kind: 'open', listener: first };
  }
  if (exit !== undefined) {
    return exit.code === 0 ? { kind: 'done' } : { kind: 'failed', code: exit.code };
  }
  return now - run.startedAt >= RUN_PORT_WAIT_MS ? { kind: 'quiet' } : { kind: 'wait' };
};
