import { countNoun } from '../../../shared/utils/countNoun';
import type { WorkEntry } from './workTypes';

type Params = {
  readonly entry: Pick<WorkEntry, 'rows'>;
};

export const agentsCountOf = ({ entry }: Params): string | null => {
  const agents = entry.rows.filter(({ row }) => row.kind === 'agent').length;
  if (agents > 0) {
    return countNoun({ count: agents, one: 'agent' });
  }
  return entry.rows.length === 0 ? null : `${entry.rows.length} refused`;
};
