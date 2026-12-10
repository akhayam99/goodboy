import { useState } from 'react';
import { Button, FieldError, FormActions, Input } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import { useLinkFigmaFrame } from '../hooks/useLinkFigmaFrame';

type Props = {
  readonly sessionId: SessionId;
  readonly onBack: () => void;
  readonly onDone: () => void;
};

const ERROR_ID = 'figma-design-error';
const LABEL = 'Link design';

export const FigmaDesignForm = ({ sessionId, onBack, onDone }: Props) => {
  const [text, setText] = useState('');
  const { error, isBusy, link, clearError } = useLinkFigmaFrame({ sessionId });
  return (
    <form
      className="flex w-full min-w-0 flex-col gap-default p-default"
      aria-label="Add Figma design"
      onSubmit={(event) => {
        event.preventDefault();
        void link({ text }).then((isLinked) => {
          if (isLinked) {
            onDone();
          }
        });
      }}
    >
      <Input
        autoFocus
        className="min-w-0"
        value={text}
        placeholder="Paste a Figma frame link"
        aria-label="Figma frame link"
        aria-invalid={error !== null}
        aria-describedby={error === null ? undefined : ERROR_ID}
        onChange={(event) => {
          setText(event.target.value);
          clearError();
        }}
      />
      <FieldError id={ERROR_ID} error={error} />
      <FormActions>
        <Button variant="ghost" size="xs" onClick={onBack}>
          Back
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="xs"
          intent={actionIntentOf({ verb: LABEL })}
          isBusy={isBusy}
          disabled={text.trim() === ''}
        >
          {LABEL}
        </Button>
      </FormActions>
    </form>
  );
};
