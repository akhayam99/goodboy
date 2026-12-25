import type { ArtifactId, SessionId } from '@goodboy/types';
import { useSessionPlans } from '../../../store';
import { DecisionSteps } from '../../decisions/decisionSurfaces';

type Props = {
  readonly sessionId: SessionId;
  readonly artifactId: ArtifactId;
};

const SHOWN_MAX = 6;

export const PlanStepList = ({ sessionId, artifactId }: Props) => {
  const plan = useSessionPlans(sessionId).find((candidate) => candidate.id === artifactId);
  const steps = plan?.clusters ?? [];
  if (steps.length === 0) {
    return null;
  }
  const hiddenCount = Math.max(0, steps.length - SHOWN_MAX);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <DecisionSteps
        steps={steps.slice(0, SHOWN_MAX).map((step) => ({ title: step.title, note: null }))}
      />
      {hiddenCount === 0 ? null : (
        <p className="text-meta text-faint-foreground">
          {hiddenCount === 1 ? '1 more step in the plan' : `${hiddenCount} more steps in the plan`}
        </p>
      )}
    </div>
  );
};
