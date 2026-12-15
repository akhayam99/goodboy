import type { Agent, SessionId } from '@goodboy/types';
import { leadBudgetInsertionsOf } from '../chat/leadBudgetInsertionsOf';
import { useLeadBudgetRaises } from '../chat/hooks/useLeadBudgetRaises';
import { useAutoTreeViews } from '../useAutoTreeViews';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgent: Agent;
};

export const LeadBudgetFromStore = ({ sessionId, rootAgent }: Props) => {
  const views = useAutoTreeViews({ sessionId });
  const view = views.find((candidate) => candidate.tree.rootAgentId === rootAgent.id);
  const { raises, onRaised } = useLeadBudgetRaises({ treeId: view?.tree.id ?? null });
  if (view === undefined) {
    return null;
  }
  return (
    <>
      {leadBudgetInsertionsOf({ sessionId, view, raises, onRaised }).map((insertion) => (
        <div key={insertion.key}>
          {typeof insertion.node === 'function' ? null : insertion.node}
        </div>
      ))}
    </>
  );
};
