import { useDeferredValue, useMemo } from 'react';
import { SkeletonRows } from '@goodboy/ui';
import { brandId, type AgentId, type Session, type SessionId } from '@goodboy/types';
import { agentPlace, useAppStore } from '../../../../../store';
import { useDayClock } from '../../../../../shared/hooks/useDayClock';
import { useActivitySpine } from '../../../central/activity/hooks/useActivitySpine';
import { useTimelineOpen } from '../../../hooks/useTimelineOpen';
import { openAgentStory } from '../../../openAgentStory';
import { trailRowsOf, type TrailItemRow } from './trailRowsOf';
import { TrailRowView } from './TrailRowView';

type Props = {
  readonly session: Session;
  readonly isWorkTold: boolean;
  readonly isAskTold: boolean;
};

type OpenParams = {
  readonly row: TrailItemRow;
};

const TRAIL_ROWS = 8;
const SKELETON_ROWS = 4;
const NO_MOUNTS: ReadonlyArray<never> = [];
const NO_MOUNT_IDS: ReadonlySet<string> = new Set();
const NO_ENTRIES: ReadonlyArray<never> = [];

export const OverviewTrail = ({ session, isWorkTold, isAskTold }: Props) => {
  const sessionId = session.id;
  const mounts = useAppStore((state) => state.sessionProjectMounts[sessionId] ?? NO_MOUNTS);
  const navigate = useAppStore((state) => state.navigate);
  const drawnSessionId = useDeferredValue<SessionId | null>(sessionId, null);
  const targetOf = useTimelineOpen({ sessionId });
  const now = useDayClock();
  const spine = useActivitySpine({
    session,
    mounts,
    query: '',
    mountIds: NO_MOUNT_IDS,
    focusAgentId: null,
    extraEntries: NO_ENTRIES,
  });
  const rows = useMemo(
    () => trailRowsOf({ items: spine.all, limit: TRAIL_ROWS, now, isWorkTold, isAskTold }),
    [isAskTold, isWorkTold, now, spine.all],
  );
  if (drawnSessionId !== sessionId || (!spine.isLoaded && spine.all.length === 0)) {
    return <SkeletonRows label="Loading the activity" count={SKELETON_ROWS} />;
  }
  const openOf = ({ row }: OpenParams) => {
    if (row.kind === 'request') {
      return {
        label: 'Open run',
        open: () =>
          openAgentStory({
            sessionId,
            leadAgentId: brandId<AgentId>({ value: row.leadAgentId }),
            storyAgentId: null,
            requestIndex: row.work.index,
          }),
      };
    }
    const target = row.entry === null ? null : targetOf({ entry: row.entry });
    if (target !== null) {
      return target;
    }
    const { agentId } = row;
    return agentId === null
      ? null
      : {
          label: 'Open agent',
          open: () =>
            navigate({
              to: agentPlace({ sessionId, agentId: brandId<AgentId>({ value: agentId }) }),
            }),
        };
  };
  return (
    <div data-overview-recent="" className="@container/trail flex min-w-0 flex-col">
      {rows.map((row, index) => {
        if (row.kind === 'day') {
          return (
            <span
              key={row.id}
              data-trail-day=""
              className="flex h-7 items-center text-meta text-faint-foreground"
            >
              {row.label}
            </span>
          );
        }
        const target = openOf({ row });
        const before = rows[index - 1];
        const after = rows[index + 1];
        return (
          <TrailRowView
            key={row.id}
            sessionId={sessionId}
            row={row}
            isFirst={before === undefined || before.kind === 'day'}
            isLast={after === undefined || after.kind === 'day'}
            label={target?.label}
            onOpen={target?.open}
          />
        );
      })}
    </div>
  );
};
