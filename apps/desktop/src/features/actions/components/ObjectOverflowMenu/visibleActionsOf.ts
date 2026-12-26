import type { ResolvedAction } from '../../types';

type Params = {
  readonly actions: ReadonlyArray<ResolvedAction>;
  readonly omit: ReadonlyArray<string>;
  readonly relabel: ReadonlyMap<string, string> | null;
};

export const visibleActionsOf = ({
  actions,
  omit,
  relabel,
}: Params): ReadonlyArray<ResolvedAction> =>
  actions
    .filter((action) => !omit.includes(action.id))
    .map((action) => {
      const label = relabel?.get(action.id);
      return label === undefined ? action : { ...action, label };
    });
