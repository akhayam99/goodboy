import { ICON_SIZE, cn, tintClasses } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { trailMarkOfEntry } from '../../components/SessionOverviewPane/OverviewTrail/trailMarkOf';
import { useTimelineOpen } from '../../hooks/useTimelineOpen';
import type { SpineFact } from '../../timeline/sessionSpineTypes';
import { ActivityDetails } from './ActivityDetails';
import { ActivityParts } from './ActivityParts';
import { ActivityVerb } from './ActivityVerb';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly sessionId: SessionId;
  readonly fact: SpineFact;
  readonly isLast: boolean;
  readonly onFocusAgent: (params: FocusParams) => void;
};

export const ActivityFactRow = ({ sessionId, fact, isLast, onFocusAgent }: Props) => {
  const targetOf = useTimelineOpen({ sessionId });
  const target = fact.entry === null ? null : targetOf({ entry: fact.entry });
  const { icon: Icon, tone } = trailMarkOfEntry({ entry: fact.entry });
  return (
    <li
      data-activity-fact={fact.id}
      className={cn(
        'relative grid min-w-0 grid-cols-[28px_minmax(0,1fr)] gap-x-tight',
        !isLast &&
          'before:absolute before:top-7 before:-bottom-4 before:left-3.5 before:w-px before:bg-border',
      )}
    >
      <span aria-hidden className="flex h-6 w-7 items-center justify-center">
        <Icon
          size={ICON_SIZE.notice}
          className={tone === 'neutral' ? 'text-muted-foreground' : tintClasses(tone).icon}
        />
      </span>
      <div className="flex min-w-0 items-baseline gap-tight">
        <div className="flex min-w-0 flex-1 flex-col gap-1 py-0.5 text-body wrap-anywhere text-muted-foreground">
          <span className="min-w-0">
            <ActivityParts parts={fact.parts} onFocusAgent={onFocusAgent} />
          </span>
          <ActivityDetails details={fact.details} />
        </div>
        {target === null ? null : <ActivityVerb label={target.label} onClick={target.open} />}
        <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
          {formatClock({ at: fact.atMs })}
        </span>
      </div>
    </li>
  );
};
