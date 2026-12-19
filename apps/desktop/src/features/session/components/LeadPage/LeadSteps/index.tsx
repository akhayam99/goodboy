import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { LeadStepItem } from './LeadStepItem';
import { planLinesOf } from './planLinesOf';
import { stepLinesOf } from './stepLinesOf';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
};

export const LeadSteps = ({ sessionId, rootAgentId }: Props) => {
  const view = useAppStore((state) =>
    state.autoTreeViews[sessionId]?.find((candidate) => candidate.tree.rootAgentId === rootAgentId),
  );
  if (view === undefined) {
    return null;
  }
  const planLines = planLinesOf({ view });
  const guide = view.guide ?? null;
  if (planLines === null && (guide === null || guide.steps.length === 0)) {
    return null;
  }
  const lines =
    planLines ?? (guide === null ? [] : stepLinesOf({ guide, delegations: view.delegations }));
  const heading = planLines === null ? 'Usual steps' : 'Plan';
  return (
    <section aria-label={heading} className="flex min-w-0 flex-col gap-2">
      <span className="text-meta text-faint-foreground">{heading}</span>
      <ol className="flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2">
        {lines.map((line) => (
          <LeadStepItem key={line.key} line={line} />
        ))}
      </ol>
    </section>
  );
};
