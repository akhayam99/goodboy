import { useCallChipStore } from '../../callChipStore';
import { isEventJoinedOf } from '../../isEventJoinedOf';

type Params = {
  readonly eventId: string | null;
};

export const useIsEventJoined = ({ eventId }: Params): boolean =>
  useCallChipStore(({ state }) => isEventJoinedOf({ state, eventId }));
