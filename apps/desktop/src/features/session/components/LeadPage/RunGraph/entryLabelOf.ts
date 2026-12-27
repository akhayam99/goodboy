import { countNoun } from '../../../../../shared/utils/countNoun';
import type { WorkEntry, WorkState } from '../../../work/workTypes';

type Params = {
  readonly entry: Pick<WorkEntry, 'rows' | 'state'>;
  readonly title: string;
};

const STATE_WORD = {
  needsYou: 'needs you',
  running: 'running',
  notOk: 'not ok',
  stopped: 'stopped',
  done: 'done',
} as const satisfies Readonly<Record<WorkState, string>>;

export const entryLabelOf = ({ entry, title }: Params): string => {
  const { length: count } = entry.rows;
  const agents = count === 0 ? '' : `${countNoun({ count, one: 'agent' })}, `;
  return `Request, ${agents}${STATE_WORD[entry.state]}. ${title}`;
};
