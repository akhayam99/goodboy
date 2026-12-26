import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId, TurnEvent } from '@goodboy/types';
import { turnsBeforeRequest } from './turnsBeforeRequest';

type Params = {
  readonly provider: ProviderId;
  readonly events: ReadonlyArray<TurnEvent>;
};

export const replayedEventsOf = ({ provider, events }: Params): ReadonlyArray<TurnEvent> =>
  providerFlags({ id: provider }).shouldReplayHistoryAsText
    ? events
    : turnsBeforeRequest({ events });
