import type { SessionId } from '@goodboy/types';
import { sessionPlace, useAppStore } from '../../store';
import { moveKeyboardToCell } from '../shellFocus/moveKeyboardToCell';

type Params = {
  readonly sessionId: SessionId;
};

export const focusStageSession = ({ sessionId }: Params): void => {
  const state = useAppStore.getState();
  state.navigate({
    to: sessionPlace({
      sessionId,
      lens: state.activeLens[sessionId] ?? null,
      agentId: state.selectedAgentId[sessionId] ?? null,
    }),
  });
  moveKeyboardToCell({ sessionId });
};
