import { useMemo } from 'react';
import { SidebarSection } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useCurrentSession, useSessions } from '../../../../store';
import { usePinnedSessionIds } from '../../../../store/slices/session-pins/selectors';
import { usePinDragView } from '../../hooks/usePinDragView';
import { pinPreviewOf } from '../../pinDrag/pinPreviewOf';
import { PinnedSessionRow } from './PinnedSessionRow';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly isInSession: boolean;
};

export const PinnedSessions = ({ workspaceId, isInSession }: Props) => {
  const sessions = useSessions();
  const current = useCurrentSession();
  const storedIds = usePinnedSessionIds({ workspaceId });
  const drag = usePinDragView();
  const pinnedIds = useMemo(
    () => pinPreviewOf({ pinnedIds: storedIds, view: drag }),
    [storedIds, drag],
  );
  const pinned = useMemo(
    () => pinnedIds.flatMap((id) => sessions.filter((session) => session.id === id)),
    [pinnedIds, sessions],
  );
  const isPlaceOpen = drag !== null && !drag.isSettling;
  if (pinned.length === 0 && !isPlaceOpen) {
    return null;
  }
  return (
    <SidebarSection label="Pinned" scroll="cap">
      {pinned.length === 0 ? (
        <div data-pin-empty="" className="h-8 shrink-0 rounded-lg row-slot" />
      ) : null}
      {pinned.map((session) => (
        <PinnedSessionRow
          key={session.id}
          session={session}
          isCurrent={isInSession && current?.id === session.id}
          kind="pinned"
        />
      ))}
    </SidebarSection>
  );
};
