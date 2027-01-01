import type { SessionId } from '@goodboy/types';
import { sessionPlace, useAppStore } from '../../store';
import { captureLocation } from '../../store/slices/navigation/captureLocation';
import { moveKeyboardToCell } from '../shellFocus/moveKeyboardToCell';

type Params = {
  readonly sessionId: SessionId;
};

export const focusStageSession = ({ sessionId }: Params): void => {
  const state = useAppStore.getState();
  const { place } = captureLocation({ state: { ...state, currentSessionId: sessionId } });
  state.navigate({
    to: sessionPlace({
      sessionId,
      lens: state.activeLens[sessionId] ?? null,
      agentId: state.selectedAgentId[sessionId] ?? null,
      target: place.at === 'session' ? place.view.target : null,
    }),
  });
  moveKeyboardToCell({ id: sessionId });
};
