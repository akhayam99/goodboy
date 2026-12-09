import { useMemo } from 'react';
import { SidebarSection } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useCurrentSession, useSessions } from '../../../../store';
import { usePinnedSessionIds } from '../../../../store/slices/session-pins/selectors';
import { SessionsPopover } from '../SessionsPopover';
import { PinnedSessionRow } from './PinnedSessionRow';
import { pinnedShownOf } from './pinnedShownOf';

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
  const { shown, hiddenCount } = pinnedShownOf({
    pinned,
    current: isInSession ? current : null,
  });
  return (
    <SidebarSection label="Pinned">
      {shown.map((entry) => (
        <PinnedSessionRow
          key={entry.session.id}
          session={entry.session}
          isCurrent={isInSession && current?.id === entry.session.id}
          isGuest={entry.isGuest}
        />
      ))}
      <SessionsPopover moreCount={hiddenCount} />
    </SidebarSection>
  );
};
