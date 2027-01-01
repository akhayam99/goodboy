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
  const others = paneLeavesOf({ tree }).filter((leaf) => leaf.id !== sessionId);
  const beside = SIDES.map((side) => paneNeighbourOf({ tree, fromId: sessionId, side }));
  const next = beside.find((id) => others.some((leaf) => leaf.id === id)) ?? others[0]?.id;
  return next == null ? null : brandId<SessionId>({ value: next });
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
