import type { SpineState } from '@goodboy/ui/run-spine';
import type { RunGraphStateKey } from '../../../../auto/graph/runGraphTypes';

const SPINE_STATE: Readonly<Record<RunGraphStateKey, SpineState>> = {
  done: 'done',
  failed: 'failed',
  needs_you: 'needsYou',
  running: 'running',
  queued: 'queued',
  refused: 'refused',
  stopped: 'stopped',
  blocked: 'blocked',
  needs_approval: 'needsApproval',
  skipped: 'skipped',
  timed_out: 'timedOut',
};

type Params = {
  readonly key: RunGraphStateKey;
};

export const spineStateOf = ({ key }: Params): SpineState => SPINE_STATE[key];
