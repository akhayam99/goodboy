import { paneNeighbourOf, type PaneNode, type PaneSide } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../utils/sessionTitle';
import { selectStageSessionIds } from './selectStageSessionIds';
import { selectStageTree } from './selectStageTree';
import { selectStageViewTree } from './selectStageViewTree';
import { focusStageSession } from './focusStageSession';
import { noteStageOutcome } from './noteStageOutcome';

type Params = {
  readonly sessionId: SessionId;
};

type NextParams = {
  readonly tree: PaneNode | null;
  readonly sessionId: SessionId;
  readonly others: ReadonlyArray<SessionId>;
};

const SIDES: ReadonlyArray<PaneSide> = ['left', 'right', 'top', 'bottom'];

const nextOf = ({ tree, sessionId, others }: NextParams): SessionId | null => {
  for (const side of SIDES) {
    const found = paneNeighbourOf({ tree, fromId: sessionId, side });
    const session = others.find((id) => id === found);
    if (session !== undefined) {
      return session;
    }
  }
  return others[0] ?? null;
};

export const closeStageSession = async ({ sessionId }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  const others = selectStageSessionIds({ state }).filter((id) => id !== sessionId);
  const isAlone = state.currentSessionId === sessionId && others.length === 0;
  if (workspaceId === null || selectStageTree({ state }) === null || isAlone) {
    state.closeSession({ sessionId });
    return;
  }
  const title = sessionTitle({ session: sessionById(state.sessions, sessionId) });
  const next = nextOf({ tree: selectStageViewTree({ state }), sessionId, others });
  if (next !== null && state.currentSessionId === sessionId) {
    focusStageSession({ sessionId: next });
  }
  const outcome = await state.closeStageCell({ workspaceId, sessionId, title });
  noteStageOutcome({ workspaceId, outcome });
};
