import type { WorkEntry } from '../../../work/workTypes';
import { hasAgentRow } from './hasAgentRow';
import { runFoldKeys } from './runFoldKeys';

type Params = {
  readonly entry: Pick<WorkEntry, 'steps'>;
  readonly entryKey: string;
  readonly rowKey: string;
};

export const foldKeysOfRow = ({ entry, entryKey, rowKey }: Params): ReadonlyArray<string> => {
  const step = entry.steps.find(({ agents }) => hasAgentRow({ agents, rowKey }));
  const stepKey = step === undefined ? null : runFoldKeys.step({ entryKey, stepKey: step.key });
  return [
    entryKey,
    ...(stepKey === null ? [] : [stepKey]),
    runFoldKeys.done({ groupKey: stepKey ?? entryKey }),
  ];
};
