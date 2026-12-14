import { useCallChipStore } from '../../callChipStore';

type Params = {
  readonly eventId: string | null;
};

export const useIsEventJoined = ({ eventId }: Params): boolean =>
  useCallChipStore(({ state }) => {
    if (eventId === null) {
      return false;
    }
    return (state.kind === 'in-call' || state.kind === 'offered') && state.call.id === eventId;
  });
