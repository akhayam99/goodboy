import { useState } from 'react';
import type { AutoTreeId, SessionId } from '@goodboy/types';
import { undoable } from '../../../../../shared/utils/undoable';
import { useAppStore } from '../../../../../store';
import { pausingSessionCapOf } from '../../../../budget/pausingSessionCapOf';
import { sessionLimitFirstOf } from '../../sessionLimitFirstOf';
import { useAutoTreeCap } from '../../useAutoTreeCap';

type Params = {
  readonly sessionId: SessionId;
  readonly treeId: AutoTreeId;
  readonly capUsd: number;
};

type RaiseParams = {
  readonly usd: number;
};

export type LeadBudgetRaise = Readonly<{
  error: string | null;
  raise: (params: RaiseParams) => Promise<boolean>;
}>;

export const useLeadBudgetRaise = ({ sessionId, treeId, capUsd }: Params): LeadBudgetRaise => {
  const save = useAutoTreeCap({ sessionId, treeId });
  const sessionCapUsd = useAppStore((state) =>
    pausingSessionCapOf({ budget: state.sessionBudgets[sessionId] }),
  );
  const [error, setError] = useState<string | null>(null);
  const capOf = (): number | null =>
    (useAppStore.getState().autoTreeViews[sessionId] ?? []).find((view) => view.tree.id === treeId)
      ?.budget?.capUsd ?? null;

  const raise = async ({ usd }: RaiseParams): Promise<boolean> => {
    const sessionFirst = sessionLimitFirstOf({ sessionCapUsd, usd });
    if (sessionFirst !== null) {
      setError(sessionFirst);
      return false;
    }
    setError(null);
    const failure = await save({ expectedCapUsd: capUsd, capUsd: usd });
    if (failure !== null) {
      setError(failure);
      return false;
    }
    undoable({
      isSilent: true,
      message: 'Lead limit changed.',
      conflictMessage: 'The Lead limit changed again, so Undo was skipped.',
      isCurrent: () => capOf() === usd,
      undo: async () => {
        const undone = await save({ expectedCapUsd: usd, capUsd });
        if (undone !== null) {
          throw new Error(undone);
        }
      },
    });
    return true;
  };

  return { error, raise };
};
