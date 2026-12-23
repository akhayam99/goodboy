import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { isEventJoinedOf } from '../../isEventJoinedOf';

type Params = {
  readonly eventId: string | null;
};

export const useIsEventJoined = ({ eventId }: Params): boolean =>
  useCallQuietStore(({ quiet }) => isEventJoinedOf({ quiet, eventId }));
