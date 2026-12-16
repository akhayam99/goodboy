import { notificationScopeFactsOf } from '../../notifications/notificationScopeFactsOf';
import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';

type Params = {
  readonly state: AppStore;
};

export const notificationScopeSeenOf = ({ state }: Params): ResolvedArgs => {
  const facts = notificationScopeFactsOf({ state });
  return {
    scope: facts.workspaceId ?? 'all',
    total: facts.total,
    unread: facts.unread,
  };
};
