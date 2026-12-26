import { useMemo, useState } from 'react';
import { Button, cn, ICON_SIZE } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import type { ReminderId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { captureKindIconOf } from '../../captureKindIconOf';
import { captureRecentRowOf, type CaptureRecentRow } from '../../captureRecentRowOf';
import { CaptureLineOpen } from '../CaptureLineOpen';
import { CaptureLineText } from '../CaptureLineText';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly now: number;
  readonly onOpenList: () => void;
};

const RECENT_COUNT = 5;

type TextParams = {
  readonly row: CaptureRecentRow;
};

const whenClassOf = ({ row }: TextParams): string =>
  row.isOverdue
    ? 'shrink-0 text-meta tabular-nums text-warning'
    : 'shrink-0 text-meta tabular-nums text-faint-foreground';

export const CaptureRecent = ({ workspaceId, now, onOpenList }: Props) => {
  const entries = useAppStore((state) => state.captureEntries);
  const [openId, setOpenId] = useState<ReminderId | null>(null);
  const [closedId, setClosedId] = useState<ReminderId | null>(null);
  const rows = useMemo<ReadonlyArray<CaptureRecentRow>>(
    () =>
      entries
        .filter((entry) => entry.workspaceId === workspaceId)
        .sort((left, right) => right.createdAt - left.createdAt)
        .slice(0, RECENT_COUNT)
        .map((entry) => captureRecentRowOf({ entry, now })),
    [entries, workspaceId, now],
  );
  return (
    <section aria-label="Recent" className="flex flex-col gap-tight">
      <div
        className={cn(
          'flex items-center gap-tight px-default',
          rows.length === 0 ? 'justify-end' : 'justify-between',
        )}
      >
        {rows.length === 0 ? null : <h3 className="text-meta text-faint-foreground">Recent</h3>}
        <Button size="xs" variant="quiet" aria-label="Open your list" onClick={onOpenList}>
          Your list
          <ChevronRight size={ICON_SIZE.row} aria-hidden />
        </Button>
      </div>
      {rows.length === 0 ? null : (
        <ul className="flex flex-col">
          {rows.map((row) => {
            const Icon = captureKindIconOf({ kind: row.kind });
            const opened =
              row.id === openId ? entries.find((entry) => entry.id === row.id) : undefined;
            return (
              <li
                key={row.id}
                data-capture-recent={row.id}
                className={cn(
                  'flex min-w-0 gap-tight rounded-md px-default',
                  opened === undefined ? 'h-8 items-center' : 'items-start bg-subtle py-tight',
                )}
              >
                <Icon
                  size={ICON_SIZE.control}
                  aria-hidden
                  className={cn(
                    'shrink-0',
                    row.isDone ? 'text-faint-foreground' : 'text-muted-foreground',
                  )}
                />
                {opened === undefined ? (
                  <CaptureLineText
                    text={row.text}
                    isDone={row.isDone}
                    shouldFocus={row.id === closedId}
                    onOpen={() => setOpenId(row.id)}
                  />
                ) : (
                  <CaptureLineOpen
                    entry={opened}
                    now={now}
                    isBounded
                    onClose={() => {
                      setOpenId(null);
                      setClosedId(row.id);
                    }}
                  />
                )}
                {row.when === '' || opened !== undefined ? null : (
                  <span className={whenClassOf({ row })}>{row.when}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
