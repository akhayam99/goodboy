import type { TurnEvent } from '@goodboy/types';
import { isImportedRunId } from './isImportedRunId';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

export const liveEventsOf = ({ events }: Params): ReadonlyArray<TurnEvent> =>
  events.some((event) => isImportedRunId({ runId: event.runId }))
    ? events.filter((event) => !isImportedRunId({ runId: event.runId }))
    : events;
