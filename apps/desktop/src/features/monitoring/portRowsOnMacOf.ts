import type { PortRow } from '@goodboy/core/monitoring';
import type { SplitPortRows } from './splitPortRows';

type Params = {
  readonly split: Pick<SplitPortRows, 'pinned' | 'goodboy' | 'workspace' | 'listening'>;
};

export const portRowsOnMacOf = ({ split }: Params): ReadonlyArray<PortRow> => [
  ...split.pinned,
  ...split.goodboy,
  ...split.workspace,
  ...split.listening,
];
