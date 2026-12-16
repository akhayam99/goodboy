import { useCallback, useDeferredValue, useMemo } from 'react';
import { brandId, type AgentId, type Session, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { agentPlace } from '../../../../store/slices/navigation/place';
import { ActivitySpine } from '../../central/activity/ActivitySpine';
import { useActivitySpine } from '../../central/activity/hooks/useActivitySpine';
import type { SpineItem } from '../../timeline/sessionSpineTypes';
import { TimelineSkeleton } from '../SessionWorkspace/parts/TimelinePane/TimelineSkeleton';
import { recentRowsOf } from './recentRowsOf';

type Props = {
  readonly session: Session;
};

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

const RECENT_ROWS = 3;
const NO_MOUNTS: ReadonlyArray<never> = [];
const NO_MOUNT_IDS: ReadonlySet<string> = new Set();
const NO_ENTRIES: ReadonlyArray<never> = [];
const NO_FORCED_IDS: ReadonlyArray<string> = [];

export const OverviewRecentRows = ({ session }: Props) => {
  const sessionId = session.id;
  const mounts = useAppStore((s) => s.sessionProjectMounts[sessionId] ?? NO_MOUNTS);
  const drawnSessionId = useDeferredValue<SessionId | null>(sessionId, null);
  const spine = useActivitySpine({
    session,
    mounts,
    query: '',
    mountIds: NO_MOUNT_IDS,
    focusAgentId: null,
    extraEntries: NO_ENTRIES,
  });
  const recent = useMemo(
    (): ReadonlyArray<SpineItem> => recentRowsOf({ items: spine.all, limit: RECENT_ROWS }),
    [spine.all],
  );
  const openAgent = useCallback(
    ({ agentId }: FocusParams) =>
      useAppStore
        .getState()
        .navigate({ to: agentPlace({ sessionId, agentId: brandId<AgentId>({ value: agentId }) }) }),
    [sessionId],
  );
  if (drawnSessionId !== sessionId || (!spine.isLoaded && spine.all.length === 0)) {
    return <TimelineSkeleton />;
  }
  return (
    <div data-overview-recent="" className="@container flex min-w-0 flex-col">
      <ActivitySpine
        sessionId={sessionId}
        items={recent}
        forcedOpenIds={NO_FORCED_IDS}
        onFocusAgent={openAgent}
      />
    </div>
  );
};
