import type { SessionId } from '@goodboy/types';
import type { SpineEvent } from '../../timeline/sessionSpineTypes';
import { ActivityRunLine } from './ActivityRunLine';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly sessionId: SessionId;
  readonly events: ReadonlyArray<SpineEvent>;
  readonly onFocusAgent: (params: FocusParams) => void;
};

export const ActivityLines = ({ sessionId, events, onFocusAgent }: Props) => (
  <ul className="flex min-w-0 flex-col gap-1">
    {events.map((event) => (
      <ActivityRunLine
        key={event.id}
        sessionId={sessionId}
        event={event}
        onFocusAgent={onFocusAgent}
      />
    ))}
  </ul>
);
