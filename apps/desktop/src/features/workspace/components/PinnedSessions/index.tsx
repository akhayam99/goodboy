import { useMemo } from 'react';
import { SidebarSection } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useCurrentSession, useSessions } from '../../../../store';
import { usePinnedSessionIds } from '../../../../store/slices/session-pins/selectors';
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
  if (pinned.length === 0) {
    return null;
  }
  return (
    <SidebarSection label="Pinned" scroll="cap">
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
