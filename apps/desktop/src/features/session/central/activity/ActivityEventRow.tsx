import type { SpineEvent } from '../../timeline/sessionSpineTypes';
import { ActivityDetails } from './ActivityDetails';
import { ActivityParts } from './ActivityParts';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly event: SpineEvent;
  readonly onFocusAgent: (params: FocusParams) => void;
};

export const ActivityEventRow = ({ event, onFocusAgent }: Props) => (
  <span className="flex min-w-0 flex-col gap-1">
    <span className="min-w-0">
      <ActivityParts parts={event.parts} onFocusAgent={onFocusAgent} />
    </span>
    <ActivityDetails details={event.details} />
  </span>
);
