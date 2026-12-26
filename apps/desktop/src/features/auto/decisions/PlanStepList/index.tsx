import type { ArtifactId, SessionId } from '@goodboy/types';
import { useSessionPlans } from '../../../../store';
import { DecisionSteps } from '../../../decisions/decisionSurfaces';
import type { PlanStep } from './planStep';
import { usePlanStepMarks } from './hooks/usePlanStepMarks';

type Props = {
  readonly sessionId: SessionId;
  readonly artifactId: ArtifactId;
  readonly revision: number;
};

const SHOWN_MAX = 6;
const NO_STEPS: ReadonlyArray<PlanStep> = [];

export const PlanStepList = ({ sessionId, artifactId, revision }: Props) => {
  const plan = useSessionPlans(sessionId).find((candidate) => candidate.id === artifactId);
  const steps = plan?.clusters ?? NO_STEPS;
  const marks = usePlanStepMarks({ artifactId, revision, steps });
  if (steps.length === 0) {
    return null;
  }
  const hiddenCount = Math.max(0, steps.length - SHOWN_MAX);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <DecisionSteps
        steps={steps
          .slice(0, SHOWN_MAX)
          .map((step, index) => ({ title: step.title, note: marks[index] ?? null }))}
      />
      {hiddenCount === 0 ? null : (
        <p className="text-meta text-faint-foreground">
          {hiddenCount === 1 ? '1 more step in the plan' : `${hiddenCount} more steps in the plan`}
        </p>
      )}
    </div>
  );
};
