import type { SessionId } from '@goodboy/types';
import { AgentsCardFrame } from './AgentsCardFrame';
import { LeadBudgetRaiseForm, type LeadBudgetRaised } from './LeadBudgetRaiseForm';
import type { LeadBudgetCard as LeadBudgetCardFacts } from './leadBudgetCardOf';

type Props = {
  readonly card: LeadBudgetCardFacts;
  readonly sessionId: SessionId;
  readonly onRaised: (params: LeadBudgetRaised) => void;
};

export const LeadBudgetCard = ({ card, sessionId, onRaised }: Props) => (
  <AgentsCardFrame
    label="The budget is running low"
    role="group"
    dataAttributes={{ 'data-lead-budget': card.treeId }}
  >
    <div className="flex min-w-0 flex-col gap-tight p-tight">
      <div className="flex min-w-0 flex-col">
        <p className="text-ui text-foreground">The budget is running low.</p>
        <p className="text-meta text-muted-foreground">{card.sentence}</p>
      </div>
      <LeadBudgetRaiseForm
        treeId={card.treeId}
        capUsd={card.capUsd}
        stepsUsd={card.stepsUsd}
        sessionId={sessionId}
        onRaised={onRaised}
      />
    </div>
  </AgentsCardFrame>
);
