import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { scopedWorkspaceId } from '../../store/slices/notifications/notificationScope';
import { NO_NOTIFICATION_FILTERS, countNotificationFacets } from './facets';

type Params = {
  readonly state: AppStore;
};

export type NotificationScopeFacts = {
  readonly workspaceId: WorkspaceId | null;
  readonly placeText: string;
  readonly total: number;
  readonly unread: number;
};

export const notificationScopeFactsOf = ({ state }: Params): NotificationScopeFacts => {
  const workspaceId = scopedWorkspaceId({ state });
  const name =
    workspaceId === null
      ? null
      : (state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? null);
  const counts = countNotificationFacets({
    buckets: state.notificationCounts,
    filters: NO_NOTIFICATION_FILTERS,
    isWorkspaceScoped: workspaceId !== null,
  });
  return {
    workspaceId,
    placeText: workspaceId === null ? 'in every workspace' : `in ${name ?? 'this workspace'}`,
    total: counts.total,
    unread: counts.unread,
  };
};
