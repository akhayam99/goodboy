import { useCallback, useMemo, useState } from 'react';
import { EmptyLine, SidebarSection } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore, useCurrentSession, useOpenSessions, useSessions } from '../../../../store';
import { usePinDragView } from '../../hooks/usePinDragView';
import { useRowWindow } from '../../hooks/useRowWindow';
import { pinPreviewOf } from '../../pinDrag/pinPreviewOf';
import { PinnedSessionRow } from '../PinnedSessions/PinnedSessionRow';
import { usePinnedSessionIds } from '../../../../store/slices/session-pins/selectors';
import { FINISHED_ROW_ID } from './finishedRowId';
import { FinishedRow } from './FinishedRow';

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
  const storedIds = usePinnedSessionIds({ workspaceId });
  const drag = usePinDragView();
  const pinnedIds = useMemo(
    () => pinPreviewOf({ pinnedIds: storedIds, view: drag }),
    [storedIds, drag],
  );
  const { open, finished } = useOpenSessions({
    workspaceId,
    pinnedIds,
    sessions,
    shownId: isInSession ? (current?.id ?? null) : null,
  });
  const [isFinishedOpen, setIsFinishedOpen] = useState(false);
  const rowsShown = useMemo(
    () => [...open, ...(finished.length === 0 ? [] : [null]), ...(isFinishedOpen ? finished : [])],
    [open, finished, isFinishedOpen],
  );
  const rowIndexes = useMemo(
    () =>
      new Map(
        rowsShown.map((session, index) => [
          session === null ? FINISHED_ROW_ID : `session-${session.id}`,
          index,
        ]),
      ),
    [rowsShown],
  );
  const indexOfRow = useCallback((rowId: string) => rowIndexes.get(rowId) ?? null, [rowIndexes]);
  const rows = useRowWindow({
    count: rowsShown.length,
    pitchPx: ROW_PITCH_PX,
    overscan: ROW_OVERSCAN,
    currentRowId: isInSession && current != null ? `session-${current.id}` : null,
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
        {rowsShown
          .slice(rows.start, rows.end)
          .map((session) =>
            session === null ? (
              <FinishedRow
                key={FINISHED_ROW_ID}
                count={finished.length}
                isOpen={isFinishedOpen}
                onToggle={() => setIsFinishedOpen((wasOpen) => !wasOpen)}
              />
            ) : (
              <PinnedSessionRow
                key={session.id}
                session={session}
                isCurrent={isInSession && current?.id === session.id}
                kind="open"
              />
            ),
          )}
      </div>
      {isLoaded && rowsShown.length === 0 ? (
        <EmptyLine className="px-3">No open sessions yet.</EmptyLine>
      ) : null}
    </SidebarSection>
  );
};
