import { useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useIsWindowFocused } from '../../../../shared/hooks/useIsWindowFocused';
import { placeholderRecordOf } from '../../../integrations/starred/placeholderRecordOf';
import { attachLinkedSession, type LinkedSessionIndex } from '../../attachLinkedSession';
import { filterInboxRecords, type InboxFilters } from '../../kindFilter';
import { orderInboxRecords } from '../../orderInboxRecords';
import { shownTaskRecords } from '../../shownTaskRecords';
import type { TaskGroup } from '../../taskGroups';
import { taskGroupTotalsOf } from '../../taskGroupTotalsOf';
import { OLD_TASKS_KEY, taskListGroupsOf } from '../../taskListGroupsOf';
import type { TaskListView } from '../../taskListViewStorage';
import type { InboxRecord } from '../../types';
import type { StarredRow } from '../../useInboxStars';
import { useIsFirstLoad } from '../useIsFirstLoad';
import { useSteadyTaskGroups } from '../useSteadyTaskGroups';

const STARRED_GROUP_KEY = 'starred';

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly isLoading: boolean;
  readonly query: string;
  readonly filters: InboxFilters;
  readonly view: TaskListView;
  readonly sessionFilter: SessionId | null;
  readonly projectNames: Readonly<Record<string, string>>;
  readonly starredRows: ReadonlyArray<StarredRow>;
  readonly isStarred: (record: InboxRecord) => boolean;
  readonly linkedSessions: LinkedSessionIndex;
};

type GroupParams = {
  readonly group: TaskGroup;
};

type HoldParams = {
  readonly isOver: boolean;
};

type ExpandParams = {
  readonly key: string | null;
};

type TaskListGroups = {
  readonly groups: ReadonlyArray<TaskGroup>;
  readonly starred: {
    readonly key: string;
    readonly rows: ReadonlyArray<StarredRow>;
    readonly records: ReadonlyArray<InboxRecord>;
  };
  readonly shownRecords: ReadonlyArray<InboxRecord>;
  readonly allRecords: ReadonlyArray<InboxRecord>;
  readonly expandedKey: string | null;
  readonly isExpanded: (params: GroupParams) => boolean;
  readonly totalOf: (params: GroupParams) => number;
  readonly expand: (params: ExpandParams) => void;
  readonly toggleOld: () => void;
  readonly hold: (params: HoldParams) => void;
};

export const useTaskListGroups = ({
  records,
  isLoading,
  query,
  filters,
  view,
  sessionFilter,
  projectNames,
  starredRows,
  isStarred,
  linkedSessions,
}: Params): TaskListGroups => {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [isOldOpen, setIsOldOpen] = useState(false);
  const [isPointerOver, setIsPointerOver] = useState(false);
  const isFirstLoad = useIsFirstLoad({ isLoading });
  const isInFront = useIsWindowFocused();
  const isHeld = isPointerOver && isInFront && !isFirstLoad;
  const [now] = useState(() => Date.now());
  const viewKey = JSON.stringify([view, filters, query, sessionFilter]);
  const { groupBy } = view;

  const matching = useMemo(
    () => filterInboxRecords({ records, query, filters, isStarred }),
    [records, query, filters, isStarred],
  );
  const liveGroups = useMemo(
    () =>
      taskListGroupsOf({
        records: matching.filter((record) => !isStarred(record)),
        groupBy,
        projectNames,
        query,
        now,
      }),
    [matching, isStarred, groupBy, projectNames, query, now],
  );
  const groups = useSteadyTaskGroups({ groups: liveGroups, viewKey, isHeld });
  const totals = useMemo(
    () =>
      groupBy === 'people' ? null : taskGroupTotalsOf({ records: matching, groupBy, projectNames }),
    [matching, groupBy, projectNames],
  );
  const totalOf = ({ group }: GroupParams): number => {
    const live = liveGroups.find((candidate) => candidate.key === group.key)?.records.length ?? 0;
    const starredCount = (totals?.get(group.key) ?? live) - live;
    return group.records.length + starredCount;
  };

  const matchingStarred = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return starredRows.filter((row) =>
      row.record === null
        ? needle === '' ||
          row.issue.identifier.toLowerCase().includes(needle) ||
          row.issue.title.toLowerCase().includes(needle)
        : filterInboxRecords({ records: [row.record], query, filters, isStarred }).length > 0,
    );
  }, [starredRows, query, filters, isStarred]);
  const liveStarred = useMemo(
    (): ReadonlyArray<TaskGroup> => [
      {
        key: STARRED_GROUP_KEY,
        label: 'Starred',
        name: 'Starred',
        provider: null,
        records: orderInboxRecords({
          records: matchingStarred.flatMap((row) => {
            if (row.record !== null) {
              return [row.record];
            }
            const placeholder = placeholderRecordOf(row.issue);
            return placeholder === null
              ? []
              : [attachLinkedSession({ record: placeholder, linked: linkedSessions })];
          }),
        }),
      },
    ],
    [matchingStarred, linkedSessions],
  );
  const steadyStarred = useSteadyTaskGroups({ groups: liveStarred, viewKey, isHeld });
  const starredRecords = steadyStarred[0]?.records ?? [];

  const isExpanded = ({ group }: GroupParams): boolean =>
    group.key === OLD_TASKS_KEY ? isOldOpen : groupBy === 'none' || expandedKey === group.key;
  const shownOf = ({ group }: GroupParams): ReadonlyArray<InboxRecord> =>
    group.key === OLD_TASKS_KEY && !isOldOpen
      ? []
      : shownTaskRecords({ records: group.records, isExpanded: isExpanded({ group }) });

  return {
    groups,
    starred: { key: STARRED_GROUP_KEY, rows: matchingStarred, records: starredRecords },
    shownRecords: [
      ...shownTaskRecords({
        records: starredRecords,
        isExpanded: expandedKey === STARRED_GROUP_KEY,
      }),
      ...groups.flatMap((group) => shownOf({ group })),
    ],
    allRecords: [...starredRecords, ...groups.flatMap((group) => group.records)],
    expandedKey,
    isExpanded,
    totalOf,
    expand: ({ key }) => setExpandedKey(key),
    toggleOld: () => setIsOldOpen((isOpen) => !isOpen),
    hold: ({ isOver }) => setIsPointerOver(isOver),
  };
};
