import type { AgentQueuedTurn } from '../../../store/slices/agentQueue/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';

type Params = {
  readonly queue: ReadonlyArray<AgentQueuedTurn>;
  readonly view: AutoTreeView | null;
};

const FREE: ReadonlySet<AutoTreeView['tree']['phase']> = new Set(['answering', 'done', 'finished']);

export const takenTurnsOf = ({ queue, view }: Params): ReadonlyArray<AgentQueuedTurn> => {
  if (view === null || !FREE.has(view.tree.phase)) {
    return [];
  }
  return queue.filter(
    (turn) => turn.status === 'sending' && turn.isDirect === true && turn.content.trim() !== '',
  );
};
