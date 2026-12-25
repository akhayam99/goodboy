import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { shownRefusalOf } from './shownRefusalOf';
import { userMessageTimesOf } from './userMessageTimesOf';

type Params = {
  readonly view: AutoTreeView;
};

export const areAgentRowsLiveOf = ({ view }: Params): boolean => {
  if (shownRefusalOf({ view }) !== null) {
    return false;
  }
  const lastMessageAt = userMessageTimesOf({ view }).at(-1) ?? Number.NEGATIVE_INFINITY;
  return view.delegations
    .filter((delegation) => delegation.state !== 'settled' && !delegation.isAdopted)
    .some((open) =>
      view.delegations
        .filter((delegation) => delegation.childAgentId === open.childAgentId)
        .every((delegation) => delegation.createdAt >= lastMessageAt),
    );
};
