import { useMemo } from 'react';
import { Button, cn, ICON_SIZE } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { captureKindIconOf } from '../../captureKindIconOf';
import { captureRecentRowOf, type CaptureRecentRow } from '../../captureRecentRowOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly now: number;
  readonly onOpenList: () => void;
};

const RECENT_COUNT = 5;

type TextParams = {
  readonly row: CaptureRecentRow;
};

const textClassOf = ({ row }: TextParams): string =>
  row.isDone
    ? 'min-w-0 truncate text-ui text-faint-foreground line-through'
    : 'min-w-0 truncate text-ui text-foreground';

const whenClassOf = ({ row }: TextParams): string =>
  row.isOverdue
    ? 'shrink-0 text-meta tabular-nums text-warning'
    : 'shrink-0 text-meta tabular-nums text-faint-foreground';

export const CaptureRecent = ({ workspaceId, now, onOpenList }: Props) => {
  const entries = useAppStore((state) => state.captureEntries);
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
            return (
              <li
                key={row.id}
                data-capture-recent={row.id}
                className="flex h-8 min-w-0 items-center gap-tight rounded-md px-default"
              >
                <Icon
                  size={ICON_SIZE.control}
                  aria-hidden
                  className={cn(
                    'shrink-0',
                    row.isDone ? 'text-faint-foreground' : 'text-muted-foreground',
                  )}
                />
                <span className={cn(textClassOf({ row }), 'flex-1')}>{row.text}</span>
                {row.when === '' ? null : <span className={whenClassOf({ row })}>{row.when}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
