import { railPlaceOf } from '../../../../shared/navigation/railPlaceOf';
import { selectColumnPlace } from '../../../../shared/navigation/selectColumnPlace';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { homeAnswersOf } from '../../../home/voice/homeAnswersOf';
import { homeDeck } from '../../../home/voice/homeDeck';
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
  const card = homeDeck.card({ state });
  const asking = card === null ? undefined : sessionById(state.sessions, card.sessionId);
  return {
    place: railPlaceOf({ place: selectColumnPlace({ state }) }),
    session: session === undefined ? null : sessionRefOf({ session, handles }),
    request:
      card === null
        ? null
        : {
            session: asking === undefined ? null : sessionRefOf({ session: asking, handles }),
            kind: card.kind,
            answers: homeAnswersOf({ card }).length,
          },
    dockPanels: [...new Set(state.drawerGrid.used)],
    focusedField,
  };
};
