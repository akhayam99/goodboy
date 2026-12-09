import { useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  FitColumns,
  ScrollFade,
  SegmentedTabs,
  SelectionBar,
  cn,
  useScrollMemory,
} from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../shared/components/conceptIcons';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useAppStore } from '../../../../../store';
import { useIdleCounts } from '../../../hooks/useIdleCounts';
import { useMonitoringAlerts } from '../../../hooks/useMonitoringAlerts';
import { useMonitorBoard } from '../../../hooks/useMonitorBoard';
import type { MonitoringModel } from '../../../hooks/useMonitoringModel';
import type { MonitorSort } from '../../../monitorItem';
import { MONITOR_SORT_OPTIONS } from '../../../monitorSortOptions';
import { stoppableItemsOf } from '../../../stoppableItemsOf';
import { monitoringTargetKey } from '../../../monitoringTarget';
import { BranchFilterChip } from '../BranchFilterChip';
import { HiddenFooter } from '../HiddenFooter';
import { isMonitoringEmpty } from '../isMonitoringEmpty';
import { LeftoversList } from '../LeftoversList';
import { MONITOR_COLUMNS } from '../monitorColumns';
import { MonitoringSkeleton } from '../MonitoringSkeleton';
import { MonitoringSummary } from '../MonitoringSummary';
import { AttentionLine } from '../AttentionLine';
import { MonitorSelectionContext } from '../monitorSelectionContext';
import { OutsideGroup } from '../OutsideGroup';
import { PinnedSection } from '../PinnedSection';
import { ReadFailedNotice } from '../ReadFailedNotice';
import { SessionGroupView } from '../SessionGroupView';

type Props = {
  readonly model: MonitoringModel;
  readonly memoryPrefix: string;
};

type PidParams = {
  readonly pid: number;
};

type SweptParams = {
  readonly count: number;
};

const sweptLine = ({ count }: SweptParams): string =>
  `Stopped ${count} old ${count === 1 ? 'process' : 'processes'}.`;

export const MonitoringPane = ({ model, memoryPrefix }: Props) => {
  const now = useNow(5_000);
  const idleCounts = useIdleCounts();
  const sweptCount = useAppStore((state) => state.monitorSweptCount);
  const lastStop = useAppStore((state) => state.monitorLastStop);
  const scheduleStop = useAppStore((state) => state.scheduleStop);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [sort, setSort] = useState<MonitorSort>('cpu');
  const board = useMonitorBoard({ model, sort });
  const alerts = useMonitoringAlerts({ model, now, idleCounts });
  const setMonitoringQuery = useAppStore((state) => state.setMonitoringQuery);
  const alert = alerts[0] ?? null;
  const alertItem =
    alert === null || !('pid' in alert)
      ? null
      : (model.items.find((item) => item.pid === alert.pid) ?? null);
  const alertWhere =
    alertItem === null
      ? null
      : (board.groups.find((group) => group.items.some((item) => item.pid === alertItem.pid))
          ?.where ?? null);
  const showAlert = (): void => {
    if (alert === null) {
      return;
    }
    setMonitoringQuery({
      workspaceId: model.workspaceId,
      query: 'port' in alert ? `:${alert.port}` : (alertItem?.name ?? ''),
    });
  };
  const stopAlerted = (): void => {
    if (alertItem !== null) {
      void scheduleStop({ pid: alertItem.pid, spawnId: alertItem.spawnId, name: alertItem.name });
    }
  };
  const isReady = model.status === 'ready';
  const isEmpty = isMonitoringEmpty({ model });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const onScroll = useScrollMemory({
    memoryKey: `${memoryPrefix}:${model.workspaceId}:${monitoringTargetKey({ target: model.target })}`,
    isLoaded: isReady,
    viewportRef,
  });
  const hasBody = isReady && !isEmpty && !model.isBranchEmpty;
  const stoppable = stoppableItemsOf({ items: model.items });
  const chosen = stoppable.filter((item) => selected.has(item.pid));
  const selection = useMemo(
    () => ({
      selected,
      toggle: ({ pid }: PidParams) =>
        setSelected((current) => {
          const next = new Set(current);
          if (!next.delete(pid)) {
            next.add(pid);
          }
          return next;
        }),
    }),
    [selected],
  );
  const stopChosen = (): void => {
    for (const item of chosen) {
      void scheduleStop({ pid: item.pid, spawnId: item.spawnId, name: item.name });
    }
    setSelected(new Set());
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ScrollFade
        className="flex-1"
        viewportClassName="flex flex-col pb-section"
        viewportRef={viewportRef}
        onViewportScroll={onScroll}
      >
        <MonitorSelectionContext.Provider value={selection}>
          <FitColumns
            columns={MONITOR_COLUMNS}
            className={cn('group/select-list gap-section', chosen.length > 0 && 'is-selecting')}
          >
            {model.target === null ? null : <BranchFilterChip branch={model.target.branch} />}
            {model.status === 'loading' ? <MonitoringSkeleton /> : null}
            {model.status === 'failed' ? (
              <ReadFailedNotice tone="danger" detail={model.error} />
            ) : null}
            {model.status === 'unsupported' ? (
              <EmptyState
                icon={CONCEPT_ICONS.monitoring}
                tone={CONCEPT_TONE.monitoring}
                title="Monitoring needs macOS or Linux."
                description="Windows isn't supported yet."
                size="page"
                headingLevel={2}
              />
            ) : null}
            {isReady && model.error !== null ? (
              <ReadFailedNotice tone="danger" detail={model.error} />
            ) : null}
            {isReady && model.isBranchEmpty ? (
              <EmptyState
                icon={CONCEPT_ICONS.monitoring}
                tone={CONCEPT_TONE.monitoring}
                title="Nothing running on this branch"
                size="page"
                headingLevel={2}
              />
            ) : null}
            {isEmpty ? (
              <EmptyState
                icon={CONCEPT_ICONS.monitoring}
                tone={CONCEPT_TONE.monitoring}
                title="Nothing is running."
                description="Start a script or open a terminal and it shows up here."
                size="page"
                headingLevel={2}
              />
            ) : null}
            {isReady && alert !== null ? (
              <AttentionLine
                alert={alert}
                item={alertItem}
                where={alertWhere}
                onShow={showAlert}
                onStop={stopAlerted}
              />
            ) : null}
            {hasBody ? (
              <div className="flex flex-col gap-tight px-2">
                <MonitoringSummary
                  totals={board.totals}
                  cpuHistory={board.cpuHistory}
                  memoryHistory={board.memoryHistory}
                  sort={sort}
                  onSort={setSort}
                />
                <SegmentedTabs
                  size="xs"
                  ariaLabel="Sort"
                  options={MONITOR_SORT_OPTIONS}
                  value={sort}
                  onChange={setSort}
                />
              </div>
            ) : null}
            {isReady && model.pinned.length > 0 ? (
              <PinnedSection rows={model.pinned} processOf={model.processOf} now={now} />
            ) : null}
            {isReady
              ? board.groups.map((group) => (
                  <SessionGroupView
                    key={group.key}
                    group={group}
                    now={now}
                    idleCounts={idleCounts}
                  />
                ))
              : null}
            {isReady && lastStop !== null && now - lastStop.at < 8_000 ? (
              <p role="status" className="px-2 text-meta text-faint-foreground">
                Stopped {lastStop.name}.
              </p>
            ) : null}
            {isReady && sweptCount > 0 ? (
              <p role="status" className="px-2 text-meta text-faint-foreground">
                {sweptLine({ count: sweptCount })}
              </p>
            ) : null}
            {isReady && model.leftovers.length > 0 ? (
              <LeftoversList rows={model.leftovers} now={now} />
            ) : null}
            {isReady && board.outside.length > 0 ? (
              <OutsideGroup
                items={board.outside}
                now={now}
                idleCounts={idleCounts}
                isForcedOpen={model.query !== ''}
              />
            ) : null}
            {isReady && model.hiddenCount > 0 ? <HiddenFooter count={model.hiddenCount} /> : null}
          </FitColumns>
        </MonitorSelectionContext.Provider>
        <SelectionBar
          placement="sticky"
          ariaLabel="Selected processes"
          count={chosen.length}
          total={stoppable.length}
          verbs={[
            {
              id: 'stop',
              label: `Stop ${chosen.length}`,
              tone: 'danger',
              onRun: stopChosen,
            },
          ]}
          onClear={() => setSelected(new Set())}
          onSelectAll={() => setSelected(new Set(stoppable.map((item) => item.pid)))}
        />
      </ScrollFade>
    </div>
  );
};
