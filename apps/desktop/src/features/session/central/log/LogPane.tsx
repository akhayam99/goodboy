import { useCallback, useDeferredValue, useEffect, useMemo, useState, useTransition } from 'react';
import { CheckCheck } from '@goodboy/ui/icons';
import { Button, EmptyLine, ErrorStrip, ICON_SIZE, PaneShell, SearchField } from '@goodboy/ui';
import type { MountId, Session, SessionId, SessionProjectMount } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { agentHasUnread } from '../../../../store/slices/agents/agentHasUnread';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { TimelineEmpty } from '../../components/SessionWorkspace/parts/TimelinePane/TimelineEmpty';
import { TimelineSkeleton } from '../../components/SessionWorkspace/parts/TimelinePane/TimelineSkeleton';
import { NAMES } from '../../../../shared/utils/names';
import { countNoun } from '../../../../shared/utils/countNoun';
import { useWorkEvents } from '../../hooks/useWorkEvents';
import { entryTitleOf } from '../../work/entryTitleOf';
import type { SpineRequest } from '../../timeline/sessionSpineTypes';
import { ActivityFocusChip } from '../activity/ActivityFocusChip';
import { ActivityNeeds } from '../activity/ActivityNeeds';
import { ActivityList } from '../activity/ActivityList';
import { useActivitySpine } from '../activity/hooks/useActivitySpine';
import { useAgentFocus } from '../activity/hooks/useAgentFocus';
import { ActivityProjectFilter } from './ActivityProjectFilter';
import { LOG_PAGE_ROWS, logPageOf } from './logPageOf';
import { renderedUpToOf } from './renderedUpToOf';
import { shownFinishesOf } from './shownFinishesOf';
import { spinePageOf } from './spinePageOf';
import { spinePositionOf } from './spinePositionOf';
import { workEntriesOf } from './workEntriesOf';

const MARK_SEEN_KEY = 'mark-all-seen';
const SEARCH_ENTRIES = NAMES.searchEntries;
const MIN_PROJECTS_FOR_FILTER = 2;
const WORK_LABELS: ReadonlyArray<string> = ['scripts and commands'];
const NO_MOUNT_IDS: ReadonlySet<MountId> = new Set();
const NO_MOUNTS: ReadonlyArray<SessionProjectMount> = [];

type Props = {
  readonly session: Session;
};

type ReachParams = {
  readonly itemId: string;
};

type MountIdsParams = {
  readonly mountIds: ReadonlySet<MountId>;
};

export const LogPane = ({ session }: Props) => {
  const sessionId: SessionId = session.id;
  const markAllAgentsSeen = useAppStore((s) => s.markAllAgentsSeen);
  const hasUnread = useAppStore((s) =>
    (s.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY).some((agent) => agentHasUnread(agent, false)),
  );
  const mounts = useAppStore((s) => s.sessionProjectMounts[sessionId] ?? NO_MOUNTS);
  const pending = usePendingAction({ sessionId });
  const [query, setQuery] = useState('');
  const [mountIds, setMountIds] = useState<ReadonlySet<MountId>>(NO_MOUNT_IDS);
  const [limit, setLimit] = useState(LOG_PAGE_ROWS);
  const [isShowingMore, startShowingMore] = useTransition();
  const drawnSessionId = useDeferredValue<SessionId | null>(sessionId, null);
  const work = useWorkEvents({ sessionId });
  const { focus, focusAgent, clearFocus } = useAgentFocus();
  const workEntries = useMemo(
    () => workEntriesOf({ events: work.events, mounts }),
    [mounts, work.events],
  );
  const knownMountIds = useMemo(
    () => new Set([...mountIds].filter((id) => mounts.some((mount) => mount.mountId === id))),
    [mountIds, mounts],
  );
  const spine = useActivitySpine({
    session,
    mounts,
    query,
    mountIds: knownMountIds,
    focusAgentId: focus === null ? null : focus.agentId,
    extraEntries: workEntries,
  });
  const { items, forcedOpenIds } = spine.view;
  const page = spinePageOf({ items, limit });
  const pageInfo = logPageOf({ count: page.count, limit });
  const renderedUpTo = useMemo(
    () => (spine.isLoaded ? renderedUpToOf({ items }) : null),
    [items, spine.isLoaded],
  );
  const focusRunTitle = useMemo(() => {
    if (focus === null) {
      return null;
    }
    for (const item of items) {
      if (item.kind === 'request') {
        return entryTitleOf({ entry: item.work });
      }
      if (item.kind === 'run') {
        return item.title;
      }
    }
    return null;
  }, [focus, items]);
  const isFiltered = knownMountIds.size > 0 || focus !== null;
  const isSearching = query.trim() !== '';
  const clearFilters = useCallback(() => {
    setMountIds(NO_MOUNT_IDS);
    clearFocus();
  }, [clearFocus]);

  const { all } = spine;
  const reach = useCallback(
    ({ itemId }: ReachParams): SpineRequest | null => {
      const listed = spinePositionOf({ items, itemId });
      if (listed === null) {
        setQuery('');
        clearFilters();
      }
      const position = listed ?? spinePositionOf({ items: all, itemId }) ?? 0;
      setLimit((current) => Math.max(current, position));
      const found = all.find(({ id }) => id === itemId);
      return found?.kind === 'request' ? found : null;
    },
    [all, clearFilters, items],
  );

  const shouldLoadOlder = work.hasOlder && spine.isLoaded && pageInfo.nextCount === 0;
  const { loadOlder } = work;
  useEffect(() => {
    if (!shouldLoadOlder) {
      return;
    }
    loadOlder();
  }, [loadOlder, shouldLoadOlder]);

  const body = () => {
    if (drawnSessionId !== sessionId || (!spine.isLoaded && spine.all.length === 0)) {
      return <TimelineSkeleton />;
    }
    if (items.length === 0 && isFiltered) {
      return (
        <EmptyLine
          action={
            <Button variant="ghost" size="xs" onClick={clearFilters}>
              {NAMES.clearFilters}
            </Button>
          }
        >
          {NAMES.noActivityMatches}
        </EmptyLine>
      );
    }
    if (items.length === 0) {
      return (
        <TimelineEmpty view="log" isSearching={isSearching} onClearSearch={() => setQuery('')} />
      );
    }
    return (
      <>
        <ActivityList
          session={session}
          items={page.items}
          forcedOpenIds={forcedOpenIds}
          onFocusAgent={focusAgent}
          onReach={reach}
        />
        {pageInfo.nextCount > 0 ? (
          <Button
            variant="quiet"
            size="sm"
            className="self-start"
            disabled={isShowingMore}
            aria-busy={isShowingMore}
            onClick={() => startShowingMore(() => setLimit(pageInfo.shownCount + LOG_PAGE_ROWS))}
          >
            {`${isShowingMore ? 'Showing' : 'Show'} ${countNoun({ count: pageInfo.nextCount, one: 'older entry', many: 'older entries' })}`}
          </Button>
        ) : null}
      </>
    );
  };

  const controls = (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
      {hasUnread ? (
        <Button
          variant="quiet"
          size="sm"
          isBusy={pending.pendingKeys.has(MARK_SEEN_KEY)}
          disabled={renderedUpTo === null}
          onClick={() =>
            void pending.run({
              key: MARK_SEEN_KEY,
              failureTitle: "Couldn't mark the agents as seen",
              task: () =>
                renderedUpTo === null
                  ? Promise.resolve()
                  : markAllAgentsSeen({
                      sessionId,
                      seenUpTo: renderedUpTo,
                      ...((isFiltered || isSearching) && {
                        shown: shownFinishesOf({ items: page.items }),
                      }),
                    }),
            })
          }
        >
          <CheckCheck size={ICON_SIZE.row} aria-hidden />
          {NAMES.markAsRead}
        </Button>
      ) : null}
      {mounts.length >= MIN_PROJECTS_FOR_FILTER ? (
        <ActivityProjectFilter
          mounts={mounts}
          selected={knownMountIds}
          onChange={({ mountIds: next }: MountIdsParams) => setMountIds(next)}
        />
      ) : null}
      <SearchField
        ariaLabel={SEARCH_ENTRIES}
        placeholder={SEARCH_ENTRIES}
        value={query}
        onChange={setQuery}
        className="w-56"
      />
    </div>
  );

  return (
    <PaneShell page="activity" title={NAMES.activitySection} actions={controls}>
      <div className="flex min-w-0 flex-col gap-default">
        <ActivityNeeds session={session} />
        <section aria-label="Log entries" className="@container/activity flex flex-col gap-tight">
          {focus !== null && focusRunTitle !== null ? (
            <ActivityFocusChip
              agentLabel={focus.label}
              runTitle={focusRunTitle}
              onClear={clearFocus}
            />
          ) : null}
          <ErrorStrip labels={WORK_LABELS} error={work.error} onRetry={work.retry} />
          {body()}
        </section>
      </div>
    </PaneShell>
  );
};
