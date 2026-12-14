import type { ChipState } from './callChipTypes';

type Params = {
  readonly state: ChipState;
  readonly eventId: string | null;
};

export const isEventJoinedOf = ({ state, eventId }: Params): boolean => {
  if (eventId === null) {
    return false;
  }
  return (state.kind === 'in-call' || state.kind === 'offered') && state.call.id === eventId;
};
