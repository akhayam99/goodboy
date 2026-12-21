import { paneLeavesOf, paneNeighbourOf, type PaneNode, type PaneSide } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../utils/sessionTitle';
import { selectStageTree } from './selectStageTree';
import { focusStageSession } from './focusStageSession';
import { noteStageOutcome } from './noteStageOutcome';

type Params = {
  readonly sessionId: SessionId;
};

type NextParams = {
  readonly tree: PaneNode;
  readonly sessionId: SessionId;
};

const SIDES: ReadonlyArray<PaneSide> = ['left', 'right', 'top', 'bottom'];

const nextOf = ({ tree, sessionId }: NextParams): SessionId | null => {
  for (const side of SIDES) {
    const found = paneNeighbourOf({ tree, fromId: sessionId, side });
    if (found !== null) {
      return brandId<SessionId>({ value: found });
    }
  }
  const [other] = paneLeavesOf({ tree }).filter((leaf) => leaf.id !== sessionId);
  return other === undefined ? null : brandId<SessionId>({ value: other.id });
};

export const closeStageSession = async ({ sessionId }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  const tree = selectStageTree({ state });
  if (workspaceId === null || tree === null) {
    state.closeSession({ sessionId });
    return;
  }
  const title = sessionTitle({ session: sessionById(state.sessions, sessionId) });
  const next = nextOf({ tree, sessionId });
  if (next !== null && state.currentSessionId === sessionId) {
    focusStageSession({ sessionId: next });
  }
  const outcome = await state.closeStageCell({ workspaceId, sessionId, title });
  noteStageOutcome({ workspaceId, outcome });
};
