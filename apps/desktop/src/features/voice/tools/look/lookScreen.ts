import { railPlaceOf } from '../../../../shared/navigation/railPlaceOf';
import { selectColumnPlace } from '../../../../shared/navigation/selectColumnPlace';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import type { LookBase } from './lookParams';
import { sessionRefOf } from './sessionRefOf';

export type FocusedFieldKind = 'none' | 'text' | 'terminal';

type Params = LookBase & {
  readonly focusedField: FocusedFieldKind;
};

export const lookScreen = ({ state, handles, focusedField }: Params) => {
  const session =
    state.currentSessionId === null
      ? undefined
      : sessionById(state.sessions, state.currentSessionId);
  return {
    place: railPlaceOf({ place: selectColumnPlace({ state }) }),
    session: session === undefined ? null : sessionRefOf({ session, handles }),
    dockPanels: [...new Set(state.drawerGrid.used)],
    focusedField,
  };
};
