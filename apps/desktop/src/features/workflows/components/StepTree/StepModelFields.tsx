import { SegmentedTabs } from '@goodboy/ui';
import type { EffortLevel, ProviderId, StepSize } from '@goodboy/types';
import type { ModelWeights, WeightClass } from '@goodboy/types/weights';
import type { StepDraft } from '../../engine';
import { effortsOfWeight } from '../../engine/effortsOfWeight';
import { stepSizeOfWeight } from '../../engine/stepSizeOfWeight';
import { stepWeightOf } from '../../engine/stepWeightOf';
import { WEIGHT_LABEL } from '../../engine/WEIGHT_LABEL';
import { EFFORT_LABEL } from '../../../chat/utils/chat-constants';
import { ROLE_LABEL } from '../../../session/agent-kind';

type WeightChoice = 'follow' | WeightClass;

type EffortChoice = 'default' | EffortLevel;

type Props = {
  readonly step: StepDraft;
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly modelWeights?: ModelWeights | null;
  readonly isDisabled: boolean;
  readonly onWeight?: (size: StepSize | null) => void;
  readonly onEffort: (effort: EffortLevel | null) => void;
};

const WEIGHT_OPTIONS = [
  { value: 'follow', label: 'Follows role' },
  { value: 'heavy', label: WEIGHT_LABEL.heavy },
  { value: 'standard', label: WEIGHT_LABEL.standard },
  { value: 'light', label: WEIGHT_LABEL.light },
] as const satisfies ReadonlyArray<{ readonly value: WeightChoice; readonly label: string }>;

export const StepModelFields = ({
  step,
  connectedProviders,
  modelWeights = null,
  isDisabled,
  onWeight,
  onEffort,
}: Props) => {
  const { weight, source } = stepWeightOf({
    role: step.role,
    size: step.size,
    provider: step.provider,
    model: step.model,
    overrides: modelWeights,
  });
  const weightChoice: WeightChoice = source === 'role' ? 'follow' : weight;
  const levels = effortsOfWeight({
    weight,
    providers: connectedProviders,
    overrides: modelWeights,
  });
  const shownLevels =
    step.effort !== null && !levels.includes(step.effort) ? [...levels, step.effort] : levels;
  const effortOptions: ReadonlyArray<{ readonly value: EffortChoice; readonly label: string }> = [
    { value: 'default', label: 'Default' },
    ...shownLevels.map((level) => ({ value: level, label: EFFORT_LABEL[level] })),
  ];
  const effortChoice: EffortChoice = step.effort ?? 'default';

  return (
    <>
      <div className="flex min-w-0 flex-col gap-tight px-3">
        <span className="text-meta text-muted-foreground">Weight</span>
        {onWeight === undefined ? null : (
          <SegmentedTabs
            ariaLabel="Weight"
            size="sm"
            fill
            options={WEIGHT_OPTIONS}
            value={weightChoice}
            onChange={(next) => {
              if (isDisabled || (next === weightChoice && source !== 'pin')) {
                return;
              }
              onWeight(next === 'follow' ? null : stepSizeOfWeight({ weight: next }));
            }}
          />
        )}
        {source === 'role' ? (
          <p data-testid="step-follows-role" className="text-meta text-muted-foreground">
            {`Follows the ${ROLE_LABEL[step.role]} role, a ${weight} weight. The model is picked when the step runs.`}
          </p>
        ) : null}
        {source === 'step' ? (
          <p data-testid="step-weight-note" className="text-meta text-muted-foreground">
            {`A ${weight} model is picked when the step runs.`}
          </p>
        ) : null}
        {source === 'pin' ? (
          <p data-testid="step-weight-note" className="text-meta text-muted-foreground">
            {`This step used to pin a model. It now runs on a ${weight} model, picked when the step runs.`}
          </p>
        ) : null}
      </div>
      {levels.length === 0 ? null : (
        <div className="flex min-w-0 flex-col gap-tight px-3">
          <span className="text-meta text-muted-foreground">Effort</span>
          <SegmentedTabs
            ariaLabel="Effort"
            size="sm"
            fill
            options={effortOptions}
            value={effortChoice}
            onChange={(next) => {
              if (isDisabled || next === effortChoice) {
                return;
              }
              onEffort(next === 'default' ? null : next);
            }}
          />
        </div>
      )}
    </>
  );
};
