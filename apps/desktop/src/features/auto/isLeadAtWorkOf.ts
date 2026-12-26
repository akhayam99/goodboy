import type { TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
  readonly rootTurn: TurnState | null;
};

const RESTING_PHASES: ReadonlySet<string> = new Set(['stopping', 'stopped', 'finished']);
const WORKING_STATES: ReadonlySet<string> = new Set(['accepted', 'starting', 'running']);

export const isLeadAtWorkOf = ({ view, rootTurn }: Params): boolean =>
  !RESTING_PHASES.has(view.tree.phase) &&
  (rootTurn?.kind === 'running' ||
    rootTurn?.kind === 'starting' ||
    view.delegations.some((delegation) => WORKING_STATES.has(delegation.state)));
