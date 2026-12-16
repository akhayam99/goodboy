import type { AppStore } from '../../../store/store';
import { taskTargetsOf } from './taskTargetsOf';

type Params = {
  readonly state: AppStore;
  readonly key: string;
};

export const taskLabelOf = ({ state, key }: Params): string => {
  const entry = taskTargetsOf({ state }).find((candidate) => candidate.key === key);
  if (entry === undefined) {
    return 'the task';
  }
  const where = entry.target.branch === null ? '' : ` on ${entry.target.branch}`;
  return `${entry.row.identifier} ${entry.row.title}${where}`;
};
