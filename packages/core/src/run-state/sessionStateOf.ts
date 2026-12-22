import type { RunState } from './runStateOf';

type Params = {
  readonly runs: ReadonlyArray<RunState>;
};

const WORST_FIRST: ReadonlyArray<RunState> = ['needsYou', 'running', 'queued', 'stopped'];

export const sessionStateOf = ({ runs }: Params): RunState =>
  WORST_FIRST.find((state) => runs.includes(state)) ?? 'over';
