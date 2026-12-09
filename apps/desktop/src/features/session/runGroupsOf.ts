import { NAMES } from '../../shared/utils/names';
import { runGroupKeyOf } from './runGroupKeyOf';
import type { SessionRun } from './sessionRunsOf';

type RunGroupKey = 'needsYou' | 'running' | 'idle' | 'finished';

export type RunGroup = Readonly<{
  key: RunGroupKey;
  label: string;
  runs: ReadonlyArray<SessionRun>;
}>;

const GROUPS: ReadonlyArray<Pick<RunGroup, 'key' | 'label'>> = [
  { key: 'needsYou', label: NAMES.needsYou },
  { key: 'running', label: NAMES.running },
  { key: 'idle', label: NAMES.idle },
  { key: 'finished', label: 'Finished' },
];

type Params = {
  readonly runs: ReadonlyArray<SessionRun>;
};

export const runGroupsOf = ({ runs }: Params): ReadonlyArray<RunGroup> =>
  GROUPS.map(({ key, label }) => ({
    key,
    label,
    runs: runs.filter((run) => runGroupKeyOf({ run }) === key),
  })).filter((group) => group.runs.length > 0);
