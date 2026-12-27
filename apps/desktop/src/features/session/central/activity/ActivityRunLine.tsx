import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { agentPlace } from '../../../../store/slices/navigation/place';
import { NAMES } from '../../../../shared/utils/names';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { useTimelineOpen } from '../../hooks/useTimelineOpen';
import type { SpineEvent } from '../../timeline/sessionSpineTypes';
import { ActivityDetails } from './ActivityDetails';
import { ActivityParts } from './ActivityParts';
import { ActivityVerb } from './ActivityVerb';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly sessionId: SessionId;
  readonly event: SpineEvent;
  readonly onFocusAgent: (params: FocusParams) => void;
};

type OpenParams = {
  readonly agentId: string;
};

export const ActivityRunLine = ({ sessionId, event, onFocusAgent }: Props) => {
  const targetOf = useTimelineOpen({ sessionId });
  const openAgent = ({ agentId }: OpenParams) =>
    useAppStore
      .getState()
      .navigate({ to: agentPlace({ sessionId, agentId: brandId<AgentId>({ value: agentId }) }) });
  const { open } = event;
  const target =
    open === null
      ? null
      : open.kind === 'entry'
        ? targetOf({ entry: open.entry })
        : { label: NAMES.openAgent, open: () => openAgent({ agentId: open.agentId }) };
  return (
    <li className="flex min-w-0 items-baseline gap-tight text-ui">
      <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere text-muted-foreground">
        <span className="min-w-0">
          <ActivityParts parts={event.parts} onFocusAgent={onFocusAgent} />
        </span>
        <ActivityDetails details={event.details} />
      </span>
      {target === null ? null : (
        <ActivityVerb label={event.openLabel ?? target.label} onClick={target.open} />
      )}
      <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
        {formatClock({ at: event.atMs })}
      </span>
    </li>
  );
};
