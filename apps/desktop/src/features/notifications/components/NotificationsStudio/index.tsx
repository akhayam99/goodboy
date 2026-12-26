import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect, useState } from 'react';
import { Button, EmptyState, Eyebrow, PaneShell } from '@goodboy/ui';
import { LoadOlderButton } from './LoadOlderButton';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { StudioShell } from '../../../../shared/components/StudioShell';
import { PageGuideButton } from '../../../../features/help/PageGuideButton';
import { useAppStore } from '../../../../store';
import { mapNotificationAction } from '../NotificationToastBridge/mapNotificationAction';
import { useListKeys } from '../../../../shared/hooks/useListKeys';
import { notificationGroupKey } from '../../grouping';
import {
  NO_NOTIFICATION_FILTERS,
  countNotificationFacets,
  notificationMatches,
  type NotificationFilters,
} from '../../facets';
import { NotificationRow } from '../NotificationRow';
import { NotificationsSkeleton } from './NotificationsSkeleton';
import { NotificationsHeaderActions } from './NotificationsHeaderActions';
import { NotificationsToolbar } from './NotificationsToolbar';
import { visibleDaysOf } from './visibleDaysOf';
import { revealNotificationGroup } from './revealNotificationGroup';
import type { NotificationsFacts } from '../../../actions/kinds/notifications';

type Props = {
  readonly onClose: () => void;
};

export const NotificationsStudio = ({ onClose }: Props) => {
  const notifications = useAppStore((state) => state.notifications);
  const buckets = useAppStore((state) => state.notificationCounts);
  const scope = useAppStore((state) => state.notificationScope);
  const hasOlder = useAppStore((state) => state.hasOlderNotifications);
  const isLoading = useAppStore((state) => state.notificationsLoading);
  const workspaceName = useAppStore(
    (state) => state.workspaces.find((ws) => ws.id === state.currentWorkspaceId)?.name ?? null,
  );
  const hasManyWorkspaces = useAppStore((state) => state.workspaces.length > 1);
  const loadNotifications = useAppStore((state) => state.loadNotifications);
  const setNotificationScope = useAppStore((state) => state.setNotificationScope);
  const markNotificationRead = useAppStore((state) => state.markNotificationRead);
  const markNotificationsRead = useAppStore((state) => state.markNotificationsRead);
  const reportError = useAppStore((state) => state.reportError);
  const dismissNotificationGroup = useAppStore((state) => state.dismissNotificationGroup);
  const clearNotifications = useAppStore((state) => state.clearNotifications);
  const [filters, setFilters] = useState<NotificationFilters>(NO_NOTIFICATION_FILTERS);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const { visibleGroups, days, orderedGroups, visibleKeys } = visibleDaysOf({
    notifications,
    filters,
  });
  const counts = countNotificationFacets({
    buckets,
    filters,
    isWorkspaceScoped: scope === 'workspace' && workspaceName != null,
  });
  const loadedMatching = notifications.filter((notification) =>
    notificationMatches({ notification, filters }),
  ).length;

  const groupByKey = (key: string) =>
    orderedGroups.find((group) => notificationGroupKey({ group }) === key);

  const dismissGroup = (key: string) => {
    const group = groupByKey(key);
    if (group == null) {
      return;
    }
    if (key === selectedKey) {
      const index = visibleKeys.indexOf(key);
      setSelectedKey(visibleKeys[index + 1] ?? visibleKeys[index - 1] ?? null);
    }
    void dismissNotificationGroup({ ids: group.map((notification) => notification.id) }).catch(
      (error: unknown) =>
        reportError({ recovery: CHECK_STATE, title: "Couldn't delete the notification", error }),
    );
  };

  const markGroupRead = (key: string) => {
    for (const notification of groupByKey(key) ?? []) {
      if (!notification.read) {
        void markNotificationRead(notification.id);
      }
    }
  };

  const selectGroup = (key: string) => {
    setSelectedKey(key);
    revealNotificationGroup({ key });
  };

  useListKeys({
    keys: visibleKeys,
    selectedKey,
    onSelect: selectGroup,
    onDismiss: dismissGroup,
    onActivate: (key) => {
      markGroupRead(key);
      const latest = groupByKey(key)?.[0];
      if (latest?.action == null) {
        return;
      }
      mapNotificationAction({ notification: latest })?.onClick();
    },
  });

  const clearFilters = () => setFilters(NO_NOTIFICATION_FILTERS);

  const bulkFacts: NotificationsFacts = {
    totalCount: counts.total,
    unreadCount: counts.unread,
    workspaceName: scope === 'workspace' ? workspaceName : null,
    onMarkAllRead: () => markNotificationsRead(),
    onDeleteAll: async () => {
      await clearNotifications();
      setSelectedKey(null);
    },
  };
  const headerMeta =
    notifications.length === 0
      ? undefined
      : `${counts.total} ${counts.total === 1 ? 'notification' : 'notifications'} · ${counts.unread} unread`;

  return (
    <StudioShell
      icon={CONCEPT_ICONS.notifications}
      tone={CONCEPT_TONE.notifications}
      title="Notifications"
      onClose={onClose}
    >
      {() => (
        <PaneShell
          page="notifications"
          scroll="body"
          title="Notifications"
          meta={headerMeta}
          guide={<PageGuideButton />}
          actions={<NotificationsHeaderActions facts={bulkFacts} />}
          toolbar={
            <NotificationsToolbar
              view={filters.view}
              counts={counts}
              scope={scope}
              workspaceName={hasManyWorkspaces ? workspaceName : null}
              onViewChange={(view) => setFilters({ view })}
              onScopeChange={(next) => {
                setSelectedKey(null);
                void setNotificationScope(next);
              }}
            />
          }
        >
          {isLoading && notifications.length === 0 && <NotificationsSkeleton />}
          {!isLoading && notifications.length === 0 && (
            <EmptyState
              icon={CONCEPT_ICONS.notifications}
              tone={CONCEPT_TONE.notifications}
              title="No notifications"
              size="page"
              headingLevel={2}
            />
          )}
          {notifications.length > 0 && visibleGroups.length === 0 && (
            <EmptyState
              icon={CONCEPT_ICONS.notifications}
              tone={CONCEPT_TONE.notifications}
              title="No notifications match"
              description={
                hasOlder
                  ? 'Nothing loaded matches. Older notifications may.'
                  : 'Nothing here right now.'
              }
              action={
                <Button variant="secondary" onClick={clearFilters}>
                  Show all
                </Button>
              }
              size="page"
              headingLevel={2}
            />
          )}
          {days.length > 0 && (
            <div className="flex flex-col gap-default">
              {days.map((entry) => (
                <section key={entry.day} aria-label={entry.label} className="flex flex-col gap-0.5">
                  <div className="flex items-baseline gap-2 px-3">
                    <Eyebrow label={entry.label} />
                  </div>
                  <ul className="flex flex-col gap-0.5">
                    {entry.items.map((group) => {
                      const key = notificationGroupKey({ group });
                      return (
                        <NotificationRow
                          key={key}
                          scrollKey={key}
                          notifications={group}
                          density="cozy"
                          isSelected={selectedKey === key}
                          onOpen={() => {
                            markGroupRead(key);
                            if (selectedKey === key) {
                              setSelectedKey(null);
                              return;
                            }
                            selectGroup(key);
                          }}
                          onDismiss={() => dismissGroup(key)}
                        />
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
          {hasOlder && notifications.length > 0 && (
            <div className="flex items-center justify-between gap-tight px-3 text-meta text-muted-foreground">
              <span className="tabular-nums">
                Showing {loadedMatching} of {counts.matching}
              </span>
              <LoadOlderButton />
            </div>
          )}
        </PaneShell>
      )}
    </StudioShell>
  );
};
