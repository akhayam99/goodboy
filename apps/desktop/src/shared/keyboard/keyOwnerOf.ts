import { isFidoAsking } from '../../store/slices/voice/card/isFidoAsking';
import type { AppStore } from '../../store/store';
import { topOverlayOf } from './topOverlayOf';

export type KeyOwner = 'overlay' | 'fido' | 'card';

type Params = {
  readonly state: AppStore;
};

export const keyOwnerOf = ({ state }: Params): KeyOwner => {
  if (state.notesPanel.isOpen || topOverlayOf({}) !== null) {
    return 'overlay';
  }
  return isFidoAsking({ state }) ? 'fido' : 'card';
};
