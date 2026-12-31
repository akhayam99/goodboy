import type { WorkTimeSource } from '../../../../../../features/workTreeModel/workTimeSource';
import type { AutoTreeView } from '../../../../../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
};

const NOW = Date.parse('2026-10-16T09:03:20.000Z');
const WORKED_MS = 200_000;

export const browserStepsTimeOf = ({ view }: Params): WorkTimeSource => ({
  nowMs: NOW,
  spans: [],
  history: null,
  liveStartMs: new Map(
    view.delegations.map(({ childAgentId }) => [childAgentId, NOW - WORKED_MS] as const),
  ),
  childrenOf: new Map(),
});
