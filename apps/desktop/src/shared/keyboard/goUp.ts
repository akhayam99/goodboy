import { useAppStore } from '../../store';
import { captureLocation } from '../../store/slices/navigation/captureLocation';
import { selectFocusedPlace } from '../navigation/selectFocusedPlace';
import { studioUpSlot } from '../components/StudioShell/studioUpSlot';

type Params = Record<never, never>;

export const goUp = ({}: Params): void => {
  const state = useAppStore.getState();
  const live = captureLocation({ state });
  const studioUp =
    live.studio === null && selectFocusedPlace({ state }) === null ? null : studioUpSlot.current();
  if (studioUp !== null) {
    studioUp();
    return;
  }
  state.up();
};
