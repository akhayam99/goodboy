import type { Agent, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { NAMES } from '../../../shared/utils/names';
import type { ConversationStop } from '../../../shared/types/conversationStop';
import { isLeadRunStoppable } from '../isLeadRunStoppable';

type Params = {
  readonly view: AutoTreeView;
  readonly rootTurn: TurnState | null;
  readonly rootAgent: Pick<Agent, 'status' | 'stoppedBy' | 'stoppedAt'>;
  readonly isStopping: boolean;
  readonly stop: () => void;
};

export const autoDockStopOf = ({
  view,
  rootTurn,
  rootAgent,
  isStopping,
  stop,
}: Params): ConversationStop | null => {
  const isTreeStopping = isStopping || view.tree.phase === 'stopping';
  if (!isTreeStopping && !isLeadRunStoppable({ view, rootTurn, rootAgent })) {
    return null;
  }
  return {
    label: NAMES.stopRun,
    phase: isTreeStopping ? 'stopping' : 'idle',
    sentence: '',
    stop,
  };
};
