import type { ResolvedAction } from '../../../actions/types';

type Params = {
  readonly actions: ReadonlyArray<ResolvedAction>;
};

export const artifactHeaderOmitOf = ({ actions }: Params): ReadonlyArray<string> =>
  [
    actions.find((action) => action.slot === 'primary'),
    actions.find((action) => action.slot === 'secondary'),
  ].flatMap((shown) => (shown === undefined ? [] : [shown.id]));
