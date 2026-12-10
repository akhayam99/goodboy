import { useEffect, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button, StatusMark } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { integrationLabel } from '../../../../../shared/utils/integrationLabel';
import { openInboxStudio } from '../../../../inbox/openInboxStudio';
import type { WidgetSize } from '../../../grid/homeWidgets';
import { taskRowsOf, type TaskRow } from '../../../reads/taskRowsOf';
import { EmptyLine } from '../../../WidgetCard/EmptyLine';
import { rowsFor } from '../../../WidgetCard/rowsFor';
import { WidgetRow } from '../../../WidgetCard/WidgetRow';
import { WidgetSkeleton } from '../../../WidgetCard/WidgetSkeleton';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly size: WidgetSize;
};

type Filter = 'all' | 'errors';

type OpenParams = {
  readonly row: TaskRow;
};

const openRow = ({ row }: OpenParams): void =>
  openInboxStudio({ focus: { provider: row.provider, recordKey: row.key } });

export const TaskRowsBody = ({ workspaceId, size }: Props) => {
  const [filter, setFilter] = useState<Filter>('all');
  const newRows = useAppStore((state) => state.taskNewRows[workspaceId] ?? EMPTY_ARRAY);
  const isLoading = useAppStore((state) => state.taskFeedLoading[workspaceId] ?? true);
  const failed = useAppStore((state) => state.taskFeedFailed[workspaceId] ?? EMPTY_ARRAY);
  const retry = useAppStore((state) => state.retryTaskFeed);
  const rows = taskRowsOf({ rows: newRows, limit: rowsFor({ size }) });
  const hasNoErrors = rows.errorCount === 0;
  const shown = filter === 'errors' && !hasNoErrors ? rows.errorRows : rows.rows;
  useEffect(() => {
    if (hasNoErrors) {
      setFilter('all');
    }
  }, [hasNoErrors]);
  const failure =
    failed.length === 0 ? null : (
      <EmptyLine
        text={`Couldn't load ${failed.map((provider) => integrationLabel({ provider })).join(', ')}.`}
        action={
          <Button size="xs" variant="quiet" isFlush onClick={() => retry({ workspaceId })}>
            Retry
          </Button>
        }
      />
    );
  if (isLoading && rows.total === 0) {
    return <WidgetSkeleton label="Loading tasks" />;
  }
  if (rows.total === 0 && failure !== null) {
    return failure;
  }
  if (rows.total === 0) {
    return <EmptyLine text="Nothing new since you last looked." />;
  }
  return (
    <>
      {rows.errorCount === 0 ? null : (
        <div className="flex items-center gap-tight" role="group" aria-label="Filter new tasks">
          <Button
            size="xs"
            variant="quiet"
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            All
          </Button>
          <Button
            size="xs"
            variant="quiet"
            aria-pressed={filter === 'errors'}
            onClick={() => setFilter('errors')}
          >
            {`Errors ${rows.errorCount}`}
          </Button>
        </div>
      )}
      {shown.length === 0 ? (
        <EmptyLine text="No new errors." />
      ) : (
        <ul className="flex min-w-0 flex-1 flex-col">
          {shown.map((row) => (
            <WidgetRow
              key={row.key}
              lead={<StatusMark mark={{ kind: 'dot', tone: row.isError ? 'danger' : 'unread' }} />}
              title={row.title}
              meta={`${integrationLabel({ provider: row.provider })} · ${row.identifier}`}
              label={`Open ${row.identifier}, ${row.title}`}
              onOpen={() => openRow({ row })}
            />
          ))}
        </ul>
      )}
      {failure}
    </>
  );
};
