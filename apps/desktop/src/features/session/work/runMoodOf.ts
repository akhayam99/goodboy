import type { AutoTreeState } from '../../auto/autoTreeWordOf';
import type { RunMood } from './requestEntriesOf';

type Params = {
  readonly state: AutoTreeState;
};

const MOOD = {
  running: 'live',
  asking: 'asking',
  paused: 'asking',
  failed: 'failed',
  stopping: 'stopped',
  stopped: 'stopped',
  done: 'over',
} as const satisfies Readonly<Record<AutoTreeState, RunMood>>;

export const runMoodOf = ({ state }: Params): RunMood => MOOD[state];
