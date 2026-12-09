import { useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button, StatusMark } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { openInboxStudio } from '../../../inbox/openInboxStudio';
import { useInboxRecords } from '../../../inbox/useInboxRecords';
import { primaryProjectRoot } from '../../../workspace/primaryProjectRoot';
import type { WidgetSize } from '../../grid/homeWidgets';
import { taskRowsOf, type TaskRow } from '../../reads/taskRowsOf';
import { EmptyLine } from '../../WidgetCard/EmptyLine';
import { rowsFor } from '../../WidgetCard/rowsFor';
import { WidgetRow } from '../../WidgetCard/WidgetRow';
import { WidgetSkeleton } from '../../WidgetCard/WidgetSkeleton';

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
  const rootPath = useAppStore((state) =>
    primaryProjectRoot({ projects: state.projects, workspaceId }),
  );
  const inbox = useInboxRecords({ workspaceId, rootPath: rootPath ?? '' });
  const newKeys = useAppStore((state) => state.taskNewKeys[workspaceId] ?? EMPTY_ARRAY);
  const rows = taskRowsOf({ records: inbox.records, newKeys, limit: rowsFor({ size }) });
  const shown = filter === 'errors' ? rows.errorRows : rows.rows;
  if (inbox.isLoading && rows.total === 0) {
    return <WidgetSkeleton label="Loading tasks" />;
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
    </>
  );
};
