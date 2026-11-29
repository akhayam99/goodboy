import { useMemo } from 'react';
import type { ReminderEntry, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { captureKindWordOf } from '../../captureKindWordOf';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const RECENT_COUNT = 5;

export const CaptureRecent = ({ workspaceId }: Props) => {
  const entries = useAppStore((state) => state.captureEntries);
  const recent = useMemo<ReadonlyArray<ReminderEntry>>(
    () =>
      entries
        .filter((entry) => entry.workspaceId === workspaceId && entry.trigger !== 'ci_green')
        .sort((left, right) => right.createdAt - left.createdAt)
        .slice(0, RECENT_COUNT),
    [entries, workspaceId],
  );
  if (recent.length === 0) {
    return null;
  }
  return (
    <section aria-label="Recent" className="flex flex-col gap-1">
      <h3 className="text-meta text-faint-foreground">Recent</h3>
      <ul className="flex flex-col gap-1">
        {recent.map((entry) => (
          <li
            key={entry.id}
            data-capture-recent={entry.id}
            className="flex min-w-0 items-center gap-2 text-row"
          >
            <span className="w-14 shrink-0 text-meta text-faint-foreground">
              {captureKindWordOf({ kind: entry.kind })}
            </span>
            <span
              className={
                entry.doneAt === null
                  ? 'min-w-0 truncate text-foreground'
                  : 'min-w-0 truncate text-faint-foreground line-through'
              }
            >
              {entry.text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
