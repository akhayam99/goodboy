import { brandId, type IsoDateTime, type TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
  readonly rootTurn: TurnState | null;
};

export const leadClockStartOf = ({ view, rootTurn }: Params): IsoDateTime =>
  rootTurn?.kind === 'running'
    ? rootTurn.startedAt
    : brandId<IsoDateTime>({ value: new Date(view.tree.updatedAt).toISOString() });
