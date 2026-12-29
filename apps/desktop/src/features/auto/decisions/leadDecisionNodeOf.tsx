import type { ReactNode } from 'react';
import type { Agent, SessionId } from '@goodboy/types';
import { NAMES } from '../../../shared/utils/names';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { autoLimitOpenEvent } from '../chat/autoLimitOpenEvent';
import type { AutoTreeActions } from '../chat/useAutoTreeActions';
import type { LeadDecision } from './leadDecisionsOf';
import { LeadGrant } from './LeadGrant';
import { LeadHold } from './LeadHold';
import { LeadLimit } from './LeadLimit';
import { LeadMerged } from './LeadMerged';
import { LeadNextStep } from './LeadNextStep';
import { LeadProject } from './LeadProject';
import { LeadRetry } from './LeadRetry';
import { LeadSite } from './LeadSite';

type UntoldParams = {
  readonly delegationId: string;
  readonly content: string | null;
};

type Params = {
  readonly decision: LeadDecision;
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly rootAgent: Agent;
  readonly actions: AutoTreeActions;
  readonly untold: Readonly<Record<string, string>>;
  readonly onUntold: (params: UntoldParams) => void;
};

export const leadDecisionNodeOf = ({
  decision,
  sessionId,
  view,
  rootAgent,
  actions,
  untold,
  onUntold,
}: Params): ReactNode => {
  const { id } = decision;
  switch (decision.kind) {
    case 'plan':
    case 'push':
      return null;
    case 'merged':
      return (
        <LeadMerged
          id={id}
          sessionId={sessionId}
          view={view}
          sentence={decision.sentence}
          actions={actions}
        />
      );
    case 'breaker':
      return (
        <LeadRetry
          id={id}
          view={view}
          asker={decision.card.title}
          question="No agent could start. Try again?"
          short="Nothing could start"
          reasons={[...decision.card.lines, decision.card.hint]}
          label={decision.card.retryLabel}
          actions={actions}
        />
      );
    case 'blocked':
      return (
        <LeadRetry
          id={id}
          view={view}
          asker="The run stopped on a problem"
          question={decision.canRetry ? 'Try again?' : 'Change the limit?'}
          short="The run stopped on a problem"
          reasons={[decision.phrase]}
          label={decision.canRetry ? NAMES.retry : 'Change limit'}
          actions={actions}
          {...(!decision.canRetry && {
            onAct: () =>
              window.dispatchEvent(new Event(autoLimitOpenEvent({ treeId: view.tree.id }))),
          })}
        />
      );
    case 'hold':
      return (
        <LeadHold
          id={id}
          sessionId={sessionId}
          view={view}
          rootAgent={rootAgent}
          card={decision.card}
          actions={actions}
        />
      );
    case 'limit':
      return (
        <LeadLimit
          id={id}
          sessionId={sessionId}
          view={view}
          notice={decision.notice}
          actions={actions}
        />
      );
    case 'next': {
      const { action } = decision;
      return action.browser !== null ? (
        <LeadSite id={id} sessionId={sessionId} action={action} ask={action.browser} />
      ) : (
        <LeadNextStep
          id={id}
          sessionId={sessionId}
          rootAgentId={view.tree.rootAgentId}
          action={action}
          untold={untold[action.delegationId] ?? null}
          onUntold={(content) => onUntold({ delegationId: action.delegationId, content })}
        />
      );
    }
    case 'project':
      return (
        <LeadProject
          id={id}
          sessionId={sessionId}
          rootAgentId={view.tree.rootAgentId}
          ask={decision.ask}
        />
      );
    case 'grant':
      return <LeadGrant id={id} sessionId={sessionId} bar={decision.bar} />;
    default: {
      const unreachable: never = decision;
      return unreachable;
    }
  }
};
