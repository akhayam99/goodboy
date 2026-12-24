import { ScrollFade } from '@goodboy/ui';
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
  const currentKey =
    lines.find((line) => line.state === 'attention' || line.state === 'running')?.key ?? null;
  const heading = planLines === null ? 'Usual steps' : 'Plan';
  return (
    <section aria-label={heading} className="flex min-w-0 items-center gap-default">
      <span className="shrink-0 text-meta text-faint-foreground">{heading}</span>
      <ScrollFade
        orientation="horizontal"
        scrollbar="none"
        className="min-w-0 flex-1"
        viewportClassName="overflow-y-hidden"
      >
        <ol className="flex w-max items-center gap-x-4">
          {lines.map((line) => (
            <LeadStepItem key={line.key} line={line} isCurrent={line.key === currentKey} />
          ))}
        </ol>
      </ScrollFade>
    </section>
  );
};
