import type { Plan } from '../../../commands/plan';
import { StepGlyph } from '../VoicePage/StepGlyph';

type Props = {
  readonly plan: Plan;
};

export const PlanProgress = ({ plan }: Props) => {
  const running = plan.steps.find((step) => step.status === 'running') ?? plan.steps[0];
  return (
    <div className="flex h-10 min-w-0 items-center gap-tight pl-3 pr-2">
      <StepGlyph status="running" />
      <span className="min-w-0 flex-1 truncate text-ui text-foreground">
        {running?.describe ?? `“${plan.utterance}”`}
      </span>
    </div>
  );
};
