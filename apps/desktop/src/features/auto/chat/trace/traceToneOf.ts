import type { Tone } from '@goodboy/ui';
import type { TraceNodeState } from './traceTypes';

const TONES: Readonly<Record<TraceNodeState, Tone>> = {
  done: 'success',
  running: 'info',
  notOk: 'danger',
  needsYou: 'warning',
  waiting: 'neutral',
};

type Params = {
  readonly state: TraceNodeState;
};

export const traceToneOf = ({ state }: Params): Tone => TONES[state];
