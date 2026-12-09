import type { PointerEvent } from 'react';
import type { ProviderId } from '@goodboy/types';
import type { ModelWeights } from '@goodboy/types/weights';
import { classifyStep } from '../../../../session/agent-kind';
import type { StepDraft } from '../../../engine';
import { stepWeightOf } from '../../../engine/stepWeightOf';
import type { StepPolishFields } from '../../../stepPolishFields';
import { StepEditor } from '../../StepTree/StepEditor';
import { StepRow } from '../../StepTree/StepRow';
import type { StepLaneSpan } from '../../StepTree/StepTreeLane';

type Props = {
  readonly step: StepDraft;
  readonly index: number;
  readonly span: StepLaneSpan;
  readonly stepCount: number;
  readonly modelWeights: ModelWeights | null;
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly polish: StepPolishFields;
  readonly isLocked: boolean;
  readonly isExpanded: boolean;
  readonly isEdited: boolean;
  readonly isDragging: boolean;
  readonly isSaving: boolean;
  readonly onToggle: () => void;
  readonly onStartDrag: (event: PointerEvent) => void;
  readonly onPatch: (patch: Partial<StepDraft>) => void;
  readonly onMove: (direction: -1 | 1) => void;
  readonly onDuplicate: () => void;
  readonly onSaveAsStep: () => void;
  readonly onDelete: () => void;
  readonly onDone: () => void;
};

const IDENTITY_INDEX = 0;

export const WorkflowStepRow = ({
  step,
  index,
  span,
  stepCount,
  modelWeights,
  connectedProviders,
  polish,
  isLocked,
  isExpanded,
  isEdited,
  isDragging,
  isSaving,
  onToggle,
  onStartDrag,
  onPatch,
  onMove,
  onDuplicate,
  onSaveAsStep,
  onDelete,
  onDone,
}: Props) => {
  const { weight } = stepWeightOf({
    role: step.role,
    size: step.size,
    provider: step.provider,
    model: step.model,
    overrides: modelWeights,
  });
  return (
    <StepRow
      step={step}
      ordinal={index + 1}
      kind={classifyStep({ step })}
      weight={weight}
      effort={step.effort}
      span={span}
      identityIndex={IDENTITY_INDEX}
      isExpanded={isExpanded}
      isEdited={isEdited}
      isDragging={isDragging}
      disabled={isLocked}
      onToggle={onToggle}
      onStartDrag={onStartDrag}
      onMoveUp={() => onMove(-1)}
      onMoveDown={() => onMove(1)}
      editor={
        <StepEditor
          step={step}
          ordinal={index + 1}
          stepCount={stepCount}
          connectedProviders={connectedProviders}
          modelWeights={modelWeights}
          disabled={isLocked}
          polish={polish}
          onName={(name) => onPatch({ name })}
          onRole={(role) => onPatch({ role })}
          onPrompt={(prompt) => onPatch({ prompt })}
          onExpectedOutput={(expectedOutput) => onPatch({ expectedOutput })}
          onWeight={(size) => onPatch(size === null ? { size, provider: '', model: '' } : { size })}
          onEffort={(effort) => onPatch({ effort })}
          onVerbosity={(verbosity) => onPatch({ verbosity })}
          onMoveUp={() => onMove(-1)}
          onMoveDown={() => onMove(1)}
          onDuplicate={onDuplicate}
          isSavingAsStep={isSaving}
          onSaveAsStep={onSaveAsStep}
          onDelete={onDelete}
          onDone={onDone}
        />
      }
    />
  );
};
