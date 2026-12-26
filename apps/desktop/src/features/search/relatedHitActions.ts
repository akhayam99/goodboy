import type { ResolvedAction } from '../actions/types';

const RELATED_LIMIT = 2;

type Params = {
  readonly actions: ReadonlyArray<ResolvedAction>;
};

type RankParams = {
  readonly action: ResolvedAction;
};

const FIRST_GROUPS: ReadonlyArray<ResolvedAction['group']> = ['next', 'act'];

const rankOf = ({ action }: RankParams): number => {
  const place = FIRST_GROUPS.indexOf(action.group);
  return place === -1 ? FIRST_GROUPS.length : place;
};

export const relatedHitActions = ({ actions }: Params): ReadonlyArray<ResolvedAction> =>
  actions
    .filter((action) => action.group !== 'danger' && action.label !== 'Open')
    .map((action, index) => ({ action, index }))
    .sort(
      (left, right) =>
        rankOf({ action: left.action }) - rankOf({ action: right.action }) ||
        left.index - right.index,
    )
    .slice(0, RELATED_LIMIT)
    .map(({ action }) => ({ ...action, placement: undefined }));
