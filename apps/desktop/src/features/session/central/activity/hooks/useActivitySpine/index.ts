import { useMemo } from 'react';
import type { Session, SessionProjectMount, TelemetryRecord } from '@goodboy/types';
import { useAppStore, useSessionOpenQuestions } from '../../../../../../store';
import { useAgentRoutings } from '../../../../../../shared/hooks/useAgentRoutings';
import { useDayClock } from '../../../../../../shared/hooks/useDayClock';
import { useSessionRunHistory } from '../../../../../../shared/hooks/useSessionRunHistory';
import { agentSpendById } from '../../../../../../shared/utils/agentSpendById';
import type { TimelineTopLevelEntry } from '../../../../timeline/buildTimelineGroups';
import { entriesOfView } from '../../../../timeline/activityView';
import { sessionSpineOf } from '../../../../timeline/sessionSpineOf';
import type { SpineItem } from '../../../../timeline/sessionSpineTypes';
import { spineViewOf, type SpineView } from '../../../../timeline/spineViewOf';
import { useKnownRequests } from '../../../../hooks/useKnownRequests';
import { useLeadSpeeches } from '../../../../hooks/useLeadSpeeches';
import { useSessionWorkModel } from '../../../useSessionWorkModel';

const NO_TELEMETRY: ReadonlyArray<TelemetryRecord> = [];

type Params = {
  readonly session: Session;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly query: string;
  readonly mountIds: ReadonlySet<string>;
  readonly focusAgentId: string | null;
  readonly extraEntries: ReadonlyArray<TimelineTopLevelEntry>;
};

export type ActivitySpineModel = {
  readonly isLoaded: boolean;
  readonly all: ReadonlyArray<SpineItem>;
  readonly view: SpineView;
};

export const useActivitySpine = ({
  session,
  mounts,
  query,
  mountIds,
  focusAgentId,
  extraEntries,
}: Params): ActivitySpineModel => {
  const sessionId = session.id;
  const work = useSessionWorkModel({ session });
  const openQuestions = useSessionOpenQuestions(sessionId);
  const telemetry = useAppStore((s) => s.sessionTelemetry[sessionId] ?? NO_TELEMETRY);
  const agentRunHistory = useSessionRunHistory({ sessionId });
  const now = useDayClock();
  const speechByLeadId = useLeadSpeeches({ views: work.autoTrees });
  const known = useKnownRequests({ sessionId });
  const { agents, events, liveAgentIds, settledStopIds } = work;
  const childIds = useMemo(
    () =>
      work.autoTrees.flatMap(({ delegations }) =>
        delegations.map(({ childAgentId }) => childAgentId),
      ),
    [work.autoTrees],
  );
  const routingByAgentId = useAgentRoutings({ sessionId, agentIds: childIds });
  const spendByAgentId = useMemo(
    () => agentSpendById({ records: telemetry, agents, agentRunHistory }),
    [agentRunHistory, agents, telemetry],
  );
  const inView = useMemo(
    () =>
      entriesOfView({
        entries: extraEntries.length === 0 ? work.entries : [...work.entries, ...extraEntries],
        events,
        view: 'all',
        liveAgentIds,
        settledStopIds,
      }),
    [events, extraEntries, liveAgentIds, settledStopIds, work.entries],
  );
  const all = useMemo(
    () =>
      sessionSpineOf({
        entries: inView,
        autoViews: work.autoTrees,
        agents,
        turnByAgentId: work.turnByAgentId,
        openQuestions,
        spendByAgentId,
        resolveFactsByAgentId: work.resolveFactsByAgentId,
        jobFactsByAgentId: work.jobFactsByAgentId,
        autoFactsByAgentId: work.autoFactsByAgentId,
        endedAgentIds: work.endedAgentIds,
        routingByAgentId,
        unreadAgentIds: work.unreadAgentIds,
        mounts,
        speechByLeadId,
        known,
        now,
      }),
    [
      agents,
      inView,
      known,
      mounts,
      now,
      openQuestions,
      routingByAgentId,
      speechByLeadId,
      spendByAgentId,
      work.autoFactsByAgentId,
      work.autoTrees,
      work.endedAgentIds,
      work.jobFactsByAgentId,
      work.resolveFactsByAgentId,
      work.turnByAgentId,
      work.unreadAgentIds,
    ],
  );
  const view = useMemo(
    () => spineViewOf({ items: all, query, mountIds, focusAgentId, now }),
    [all, focusAgentId, mountIds, now, query],
  );
  return { isLoaded: work.isLoaded, all, view };
};
