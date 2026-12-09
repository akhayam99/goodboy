import type { KeyboardEvent } from 'react';
import { Button } from '@goodboy/ui';
import type { AgentRole, EffortLevel, ProviderId, StepSize, VerbosityLevel } from '@goodboy/types';
import type { ModelWeights } from '@goodboy/types/weights';
import type { StepDraft } from '../../engine';
import type { StepPolishFields } from '../../stepPolishFields';
import { StepEditorFields } from './StepEditorFields';
import { StepEditorMenu } from './StepEditorMenu';

type Props = {
  readonly step: StepDraft;
  readonly ordinal: number;
  readonly stepCount: number;
  readonly estimateNote?: string | null;
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly modelWeights?: ModelWeights | null;
  readonly disabled: boolean;
  readonly polish?: StepPolishFields;
  readonly isSavingAsStep?: boolean;
  readonly doneLabel?: string;
  readonly isDoneDisabled?: boolean;
  readonly onName: (name: string) => void;
  readonly onRole: (role: AgentRole) => void;
  readonly onPrompt: (prompt: string) => void;
  readonly onExpectedOutput: (expectedOutput: string) => void;
  readonly onWeight?: (size: StepSize | null) => void;
  readonly onEffort: (effort: EffortLevel | null) => void;
  readonly onVerbosity: (verbosity: VerbosityLevel) => void;
  readonly onMoveUp?: () => void;
  readonly onMoveDown?: () => void;
  readonly onDuplicate?: () => void;
  readonly onSaveAsStep?: () => void;
  readonly deleteLabel?: string;
  readonly onDelete: () => void;
  readonly onDone: () => void;
  readonly onEscape?: () => void;
};

export const StepEditor = ({
  step,
  ordinal,
  stepCount,
  estimateNote = null,
  connectedProviders,
  modelWeights = null,
  disabled,
  polish,
  isSavingAsStep = false,
  doneLabel = 'Done',
  isDoneDisabled = false,
  onName,
  onRole,
  onPrompt,
  onExpectedOutput,
  onWeight,
  onEffort,
  onVerbosity,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onSaveAsStep,
  deleteLabel = 'Delete step',
  onDelete,
  onDone,
  onEscape = onDone,
}: Props) => {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) {
      return;
    }
    event.stopPropagation();
    onEscape();
  };

  return (
    <div
      className="@container flex flex-col gap-default px-3 pb-default pt-1"
      role="group"
      aria-label={`Edit step ${ordinal}`}
      onKeyDown={onKeyDown}
    >
      <StepEditorFields
        step={step}
        connectedProviders={connectedProviders}
        modelWeights={modelWeights}
        disabled={disabled}
        polish={polish ?? null}
        onName={onName}
        onRole={onRole}
        onPrompt={onPrompt}
        onExpectedOutput={onExpectedOutput}
        onWeight={onWeight}
        onEffort={onEffort}
        onVerbosity={onVerbosity}
        onSubmit={onDone}
      />
      <div className="flex min-w-0 items-center gap-2">
        <StepEditorMenu
          ordinal={ordinal}
          stepCount={stepCount}
          disabled={disabled || isSavingAsStep}
          canSaveAsStep={step.name.trim() !== ''}
          deleteLabel={deleteLabel}
          {...(onDuplicate !== undefined && { onDuplicate })}
          {...(onSaveAsStep !== undefined && { onSaveAsStep })}
          {...(onMoveUp !== undefined && { onMoveUp })}
          {...(onMoveDown !== undefined && { onMoveDown })}
          onDelete={onDelete}
        />
        <p
          data-testid="plan-step-estimate"
          className="min-w-0 flex-1 truncate text-meta tabular-nums text-faint-foreground"
        >
          {isSavingAsStep ? 'Saving as a step' : (estimateNote ?? '')}
        </p>
        <Button variant="secondary" size="sm" onClick={onDone} disabled={isDoneDisabled}>
          {doneLabel}
        </Button>
      </div>
    </div>
  );
};
