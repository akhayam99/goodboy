import { useMemo } from 'react';
import { SidebarSection } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useCurrentSession, useSessions } from '../../../../store';
import { usePinnedSessionIds } from '../../../../store/slices/session-pins/selectors';
import { useIsPinningNew } from '../../pinDrag/useIsPinningNew';
import { PinnedSessionRow } from './PinnedSessionRow';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly isInSession: boolean;
};

export const PinnedSessions = ({ workspaceId, isInSession }: Props) => {
  const sessions = useSessions();
  const current = useCurrentSession();
  const pinnedIds = usePinnedSessionIds({ workspaceId });
  const pinned = useMemo(
    () => pinnedIds.flatMap((id) => sessions.filter((session) => session.id === id)),
    [pinnedIds, sessions],
  );
  const isPinningNew = useIsPinningNew();
  if (pinned.length === 0 && !isPinningNew) {
    return null;
  }
  return (
    <SidebarSection label="Pinned" scroll="cap">
      {pinned.length === 0 ? <div data-pin-empty="" className="h-8 shrink-0" /> : null}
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
