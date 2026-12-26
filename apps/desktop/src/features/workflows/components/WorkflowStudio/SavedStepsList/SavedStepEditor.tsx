import type { KeyboardEvent } from 'react';
import { Copy } from '@goodboy/ui/icons';
import { Button, FormActions, ICON_SIZE } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import type { ModelWeights } from '@goodboy/types/weights';
import type { StepDraft } from '../../../engine';

import { StepEditorFields } from '../../StepTree/StepEditorFields';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { actionIntentOf } from '../../../../actions/actionIntentOf';

type Mode = 'builtin' | 'saved' | 'new';

type Props = {
  readonly mode: Mode;
  readonly draft: StepDraft;
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly modelWeights?: ModelWeights | null;
  readonly isBusy: boolean;
  readonly error: string | null;
  readonly onChange: (patch: Partial<StepDraft>) => void;
  readonly onSaveCopy: () => void;
  readonly onRemove: () => void;
  readonly onDone: () => void;
};

export const SavedStepEditor = ({
  mode,
  draft,
  connectedProviders,
  modelWeights = null,
  isBusy,
  error,
  onChange,
  onSaveCopy,
  onRemove,
  onDone,
}: Props) => {
  const isReadOnly = mode === 'builtin';
  const disabled = isReadOnly || isBusy;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) {
      return;
    }
    event.stopPropagation();
    onDone();
  };

  return (
    <div
      className="@container flex flex-col gap-default px-3 pb-default pt-1"
      onKeyDown={onKeyDown}
    >
      <StepEditorFields
        step={draft}
        connectedProviders={connectedProviders}
        modelWeights={modelWeights}
        disabled={disabled}
        polish={null}
        onName={(name) => onChange({ name })}
        onRole={(role) => onChange({ role })}
        onPrompt={(prompt) => onChange({ prompt })}
        onExpectedOutput={(expectedOutput) => onChange({ expectedOutput })}
        onEffort={(effort) => onChange({ effort })}
        onVerbosity={(verbosity) => onChange({ verbosity })}
      />
      <FormActions
        leading={
          error === null ? null : (
            <p role="alert" className="min-w-0 truncate text-meta text-danger">
              {error}
            </p>
          )
        }
      >
        {mode === 'builtin' ? (
          <Button variant="ghost" size="sm" onClick={onSaveCopy} isBusy={isBusy}>
            <Copy size={ICON_SIZE.row} aria-hidden />
            Save a copy
          </Button>
        ) : null}
        {mode === 'saved' ? (
          <Button
            intent={actionIntentOf({ verb: 'remove' })}
            variant="ghost"
            size="sm"
            onClick={onRemove}
            isBusy={isBusy}
          >
            Remove
          </Button>
        ) : null}
        {mode === 'new' ? (
          <Button
            {...actionButtonLookOf({ verb: 'discard', variant: 'ghost' })}
            size="sm"
            onClick={onRemove}
            isBusy={isBusy}
          >
            Discard
          </Button>
        ) : null}
        <Button
          variant={mode === 'new' ? 'primary' : 'secondary'}
          size="sm"
          onClick={onDone}
          isBusy={mode !== 'builtin' && isBusy}
        >
          {mode === 'new' ? 'Save step' : 'Done'}
        </Button>
      </FormActions>
    </div>
  );
};
