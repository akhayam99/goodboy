import { useCallback, useMemo } from 'react';
import { EmptyLine, SidebarSection } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore, useCurrentSession, useOpenSessions, useSessions } from '../../../store';
import { useRowWindow } from '../hooks/useRowWindow';
import { PinnedSessionRow } from './PinnedSessions/PinnedSessionRow';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly isInSession: boolean;
};

const ROW_PITCH_PX = 34;

const ROW_OVERSCAN = 6;

export const OpenSessions = ({ workspaceId, isInSession }: Props) => {
  const sessions = useSessions();
  const current = useCurrentSession();
  const isLoaded = useAppStore((state) => state.boardReady && state.switchingToWorkspaceId == null);
  const open = useOpenSessions({ workspaceId, sessions });
  const rowIndexes = useMemo(
    () => new Map(open.map((session, index) => [`session-${session.id}`, index])),
    [open],
  );
  const indexOfRow = useCallback((rowId: string) => rowIndexes.get(rowId) ?? null, [rowIndexes]);
  const rows = useRowWindow({
    count: open.length,
    pitchPx: ROW_PITCH_PX,
    overscan: ROW_OVERSCAN,
    indexOfRow,
  });
  return (
    <SidebarSection
      label="Sessions"
      scroll="fill"
      viewportRef={rows.viewportRef}
      onViewportScroll={rows.onViewportScroll}
    >
      <div
        data-open-sessions=""
        className="flex flex-col gap-0.5"
        style={{ paddingTop: rows.beforePx, paddingBottom: rows.afterPx }}
        onFocusCapture={rows.onFocusCapture}
        onBlurCapture={rows.onBlurCapture}
      >
        {open.slice(rows.start, rows.end).map((session) => (
          <PinnedSessionRow
            key={session.id}
            session={session}
            isCurrent={isInSession && current?.id === session.id}
            kind="open"
          />
        ))}
      </div>
      {isLoaded && open.length === 0 ? (
        <EmptyLine className="px-2">No open sessions yet.</EmptyLine>
      ) : null}
    </SidebarSection>
  );
};
