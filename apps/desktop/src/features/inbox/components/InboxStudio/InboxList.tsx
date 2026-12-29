import { useState, type ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button, EmptyLine, EmptyState, ListGrid, Skeleton } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { dispatchWindowEvent } from '../../../../shared/lib/dispatchWindowEvent';
import { TASK_COLUMNS } from './taskColumns';
import { TasksMovedNote } from './TasksMovedNote';
import { TaskToolRows } from './TaskToolRows';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly totalCount: number;
  readonly visibleCount: number;
  readonly connectedCount: number;
  readonly failureCount: number;
  readonly isLoading: boolean;
  readonly hasFiltersActive: boolean;
  readonly onClearFilters: () => void;
  readonly children: ReactNode;
};

export const InboxList = ({
  workspaceId,
  totalCount,
  visibleCount,
  connectedCount,
  failureCount,
  isLoading,
  hasFiltersActive,
  onClearFilters,
  children,
}: Props) => {
  const [isToolOpen, setIsToolOpen] = useState(false);
  const isShowingSkeleton = isLoading && totalCount === 0 && !isToolOpen;
  const isAsking = isToolOpen || (!isShowingSkeleton && connectedCount === 0 && totalCount === 0);
  return (
    <div className="flex flex-col gap-section">
      <TasksMovedNote workspaceId={workspaceId} />
      {isShowingSkeleton ? (
        <div className="flex flex-col" role="status" aria-label="Loading tasks">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex h-8 items-center gap-tight">
              <Skeleton className="size-4 shrink-0 rounded-full" />
              <Skeleton className="h-3 w-20 shrink-0 rounded-sm" />
              <Skeleton className="h-3 flex-1 rounded-sm" />
            </div>
          ))}
        </div>
      ) : null}
      {isAsking ? (
        <TaskToolRows
          workspaceId={workspaceId}
          onOpenChange={({ isOpen }) => setIsToolOpen(isOpen)}
        />
      ) : null}
      {!isAsking &&
      !isShowingSkeleton &&
      connectedCount > 0 &&
      totalCount === 0 &&
      failureCount === 0 ? (
        <EmptyState
          size="page"
          icon={CONCEPT_ICONS.inbox}
          title="No tasks yet"
          description="Nothing open is assigned to you."
          action={
            <Button size="sm" onClick={() => dispatchWindowEvent({ name: 'goodboy:new-session' })}>
              New session
            </Button>
          }
        />
      ) : null}
      {totalCount > 0 && visibleCount === 0 ? (
        <EmptyLine
          action={
            hasFiltersActive ? (
              <Button variant="ghost" size="xs" onClick={onClearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        >
          No tasks match.
        </EmptyLine>
      ) : null}
      {isToolOpen ? null : (
        <ListGrid label="Task items" columns={TASK_COLUMNS} isGrouped>
          {children}
        </ListGrid>
      )}
    </div>
  );
};
