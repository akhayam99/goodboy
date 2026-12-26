import { Listbox, SegmentedTabs, type ListboxOption, type SegmentedTabOption } from '@goodboy/ui';
import type { NotificationScope } from '../../../../store/slices/notifications/state';
import {
  NOTIFICATION_VIEWS,
  type NotificationFacetCounts,
  type NotificationView,
} from '../../facets';

type Props = {
  readonly view: NotificationView;
  readonly counts: NotificationFacetCounts;
  readonly scope: NotificationScope;
  readonly workspaceName: string | null;
  readonly onViewChange: (view: NotificationView) => void;
  readonly onScopeChange: (scope: NotificationScope) => void;
};

const VIEW_LABEL = {
  all: 'All',
  unread: 'Unread',
  action: 'Needs action',
} as const satisfies Record<NotificationView, string>;

export const NotificationsToolbar = ({
  view,
  counts,
  scope,
  workspaceName,
  onViewChange,
  onScopeChange,
}: Props) => {
  const views: ReadonlyArray<SegmentedTabOption<NotificationView>> = NOTIFICATION_VIEWS.map(
    (value) => ({
      value,
      label: VIEW_LABEL[value],
      ...(value !== 'all' && counts.view[value] > 0 && { badge: counts.view[value] }),
    }),
  );
  const scopes: ReadonlyArray<ListboxOption<NotificationScope>> = [
    { value: 'workspace', label: workspaceName ?? 'This workspace' },
    { value: 'all', label: 'All workspaces' },
  ];
  return (
    <>
      <SegmentedTabs
        ariaLabel="Show notifications"
        size="sm"
        options={views}
        value={view}
        onChange={onViewChange}
      />
      {workspaceName === null ? null : (
        <Listbox
          ariaLabel="Notifications from"
          trigger="quiet"
          size="sm"
          value={scope}
          options={scopes}
          onChange={onScopeChange}
        />
      )}
    </>
  );
};
