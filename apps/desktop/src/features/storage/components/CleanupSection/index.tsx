import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Info, Lock } from '@goodboy/ui/icons';
import {
  Band,
  BandRow,
  Button,
  EmptyLine,
  ICON_SIZE,
  SectionHeader,
  SectionLabel,
  SkeletonRow,
  appScrollIntoView,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CLEANUP_GROUP_ORDER } from '../../../../store/slices/cleanup/cleanupItemsOf';
import type { CleanupGroup } from '../../../../store/slices/cleanup/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import { pluralize } from '../../../../shared/utils/pluralize';
import { useCleanupItems } from '../../hooks/useCleanupItems';
import { CleanupDoneNotice } from './CleanupDoneNotice';
import { CleanupRow } from './CleanupRow';

const GROUP_LABEL = {
  worktrees: 'Session folders',
  scratch: 'Temporary folders',
  snapshots: 'Safety copies',
  'dev-copies': 'Test copies',
  'browser-stores': 'Browser data',
} as const satisfies Record<CleanupGroup, string>;

const KEPT_LABEL: Readonly<Record<string, string>> = {
  transcribe: 'Transcription model',
  'transcribe-speaker': 'Speaker model',
};

const CleanupIcon = CONCEPT_ICONS.delete;

export const CleanupSection = () => {
  const items = useCleanupItems();
  const status = useAppStore((state) => state.cleanupStatus);
  const kept = useAppStore((state) => state.cleanupKept);
  const chosenIds = useAppStore(
    useShallow((state) =>
      items
        .filter(
          (item) =>
            state.cleanupUnticked[item.id] !== true && state.cleanupRunning[item.id] !== true,
        )
        .map((item) => item.id),
    ),
  );
  const isBusy = useAppStore(
    (state) =>
      Object.keys(state.cleanupRunning).length > 0 || state.cleanupDone?.isUndoing === true,
  );
  const progress = useAppStore((state) => state.cleanupProgress);
  const focus = useAppStore((state) => state.storageFocus);
  const focusStorage = useAppStore((state) => state.focusStorage);
  const loadCleanup = useAppStore((state) => state.loadCleanup);
  const runCleanup = useAppStore((state) => state.runCleanup);
  const reportError = useAppStore((state) => state.reportError);
  const sectionRef = useRef<HTMLElement>(null);
  const [isOwnRun, setIsOwnRun] = useState(false);

  useEffect(() => {
    void loadCleanup().catch((error: unknown) =>
      reportError({ recovery: READ_FAILED, title: "Couldn't look for leftovers", error }),
    );
  }, [loadCleanup, reportError]);

  useEffect(() => {
    if (focus?.section !== 'cleanup') {
      return;
    }
    appScrollIntoView({ element: sectionRef.current, behavior: 'smooth', block: 'start' });
    focusStorage(null);
  }, [focus, focusStorage]);

  const chosen = items.filter((item) => chosenIds.includes(item.id));
  const chosenBytes = chosen.reduce((sum, item) => sum + (item.bytes ?? 0), 0);
  const isLoading = status === 'idle' && items.length === 0;

  return (
    <section
      id="storage-cleanup"
      ref={sectionRef}
      aria-label="Cleanup"
      className="flex flex-col gap-tight"
    >
      <SectionHeader
        label="Cleanup"
        headingLevel={2}
        icon={<CleanupIcon size={ICON_SIZE.row} aria-hidden />}
      />
      <CleanupDoneNotice />
      <Band variant="card">
        {isLoading ? (
          <>
            <SkeletonRow label="Looking for leftovers" />
            <SkeletonRow label="Looking for leftovers" />
          </>
        ) : items.length === 0 ? (
          <EmptyLine>
            {status === 'failed'
              ? "Couldn't look for leftovers. Open this page again to retry."
              : 'Nothing to clean.'}
          </EmptyLine>
        ) : (
          CLEANUP_GROUP_ORDER.map((group) => {
            const rows = items.filter((item) => item.group === group);
            if (rows.length === 0) {
              return null;
            }
            return (
              <div
                key={group}
                role="group"
                aria-label={GROUP_LABEL[group]}
                className="flex flex-col gap-1"
              >
                <BandRow>
                  <SectionLabel label={GROUP_LABEL[group]} count={rows.length} headingLevel={3} />
                </BandRow>
                {rows.map((item) => (
                  <CleanupRow key={item.id} item={item} />
                ))}
              </div>
            );
          })
        )}
        {kept.length === 0 ? null : (
          <div role="group" aria-label="Kept" className="flex flex-col gap-1">
            <BandRow>
              <SectionLabel label="Kept" count={kept.length} headingLevel={3} />
            </BandRow>
            {kept.map((model) => (
              <div
                key={model.name}
                className="flex items-center gap-tight rounded-sm px-2 py-2 text-body"
              >
                <Lock size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-foreground">
                    {KEPT_LABEL[model.name] ?? model.name}
                  </span>
                  <span className="truncate text-meta text-faint-foreground">
                    Needed for meetings
                  </span>
                </div>
                <span className="w-16 shrink-0 text-right text-meta tabular-nums text-foreground">
                  {formatBytes({ bytes: model.bytes })}
                </span>
              </div>
            ))}
          </div>
        )}
        <BandRow>
          <Info size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
          <span className="min-w-0 flex-1 text-meta text-faint-foreground">
            Unpushed work and live sessions are never offered.
          </span>
          <Button
            variant="primary"
            size="sm"
            isBusy={isBusy && isOwnRun}
            busyLabel={
              progress === null
                ? 'Cleaning'
                : `Cleaning ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`
            }
            disabled={chosen.length === 0 || isBusy}
            onClick={() => {
              setIsOwnRun(true);
              void runCleanup({ ids: chosen.map((item) => item.id) }).finally(() =>
                setIsOwnRun(false),
              );
            }}
          >
            {`Clean ${pluralize(chosen.length, 'item')} · ${formatBytes({ bytes: chosenBytes })}`}
          </Button>
        </BandRow>
      </Band>
    </section>
  );
};
