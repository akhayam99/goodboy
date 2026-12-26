import { useDeferredValue, useMemo } from 'react';
import { SelectableRow, SkeletonRows, TruncatedText } from '@goodboy/ui';
import type { Session, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { RelativeTime } from '../../../../shared/components/RelativeTime';
import { useActivitySpine } from '../../central/activity/hooks/useActivitySpine';
import { ActivityRunMenu } from '../../central/activity/ActivityRunMenu';
import { useTimelineOpen } from '../../hooks/useTimelineOpen';
import { recentRowsOf } from './recentRowsOf';

type Props = {
  readonly session: Session;
  readonly isWorkTold: boolean;
  readonly isAskTold: boolean;
};

const RECENT_ROWS = 3;
const NO_MOUNTS: ReadonlyArray<never> = [];
const NO_MOUNT_IDS: ReadonlySet<string> = new Set();
const NO_ENTRIES: ReadonlyArray<never> = [];

export const OverviewRecentRows = ({ session, isWorkTold, isAskTold }: Props) => {
  const sessionId = session.id;
  const mounts = useAppStore((s) => s.sessionProjectMounts[sessionId] ?? NO_MOUNTS);
  const drawnSessionId = useDeferredValue<SessionId | null>(sessionId, null);
  const targetOf = useTimelineOpen({ sessionId });
  const spine = useActivitySpine({
    session,
    mounts,
    query: '',
    mountIds: NO_MOUNT_IDS,
    focusAgentId: null,
    extraEntries: NO_ENTRIES,
  });
  const recent = useMemo(
    () => recentRowsOf({ items: spine.all, limit: RECENT_ROWS, isWorkTold, isAskTold }),
    [isAskTold, isWorkTold, spine.all],
  );
  if (drawnSessionId !== sessionId || (!spine.isLoaded && spine.all.length === 0)) {
    return <SkeletonRows label="Loading the activity" count={RECENT_ROWS} />;
  }
  return (
    <div data-overview-recent="" className="flex min-w-0 flex-col">
      {recent.map((row) => {
        const target = row.entry === null ? null : targetOf({ entry: row.entry });
        return (
          <ActivityRunMenu key={row.id} sessionId={sessionId} agentId={row.agentId} runId={row.id}>
            {(menu) => (
              <SelectableRow
                selected={false}
                onClick={target?.open}
                title={target?.label}
                {...(menu !== null && { menu })}
                className="relative -left-3 min-h-8 w-[calc(100%+24px)] min-w-0 shrink-0 items-center gap-default px-3"
              >
                <TruncatedText className="min-w-0 flex-1 text-ui text-foreground">
                  {row.text}
                </TruncatedText>
                {row.atMs > 0 ? (
                  <span className="shrink-0 text-meta text-faint-foreground">
                    <RelativeTime iso={new Date(row.atMs).toISOString()} />
                  </span>
                ) : null}
              </SelectableRow>
            )}
          </ActivityRunMenu>
        );
      })}
    </div>
  );
};
