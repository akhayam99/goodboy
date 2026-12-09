import { useState } from 'react';
import { Button, FieldError, FormActions, Input } from '@goodboy/ui';
import { actionIntentOf } from '../../../../actions/actionIntentOf';

type LinkParams = {
  readonly text: string;
};

type Props = {
  readonly error: string | null;
  readonly isBusy: boolean;
  readonly onLink: (params: LinkParams) => Promise<boolean>;
  readonly onClearError: () => void;
  readonly onDone: () => void;
};

const ERROR_ID = 'figma-frame-error';
const LABEL = 'Link frame';

export const FigmaFramePasteForm = ({ error, isBusy, onLink, onClearError, onDone }: Props) => {
  const [text, setText] = useState('');
  return (
    <form
      className="flex w-80 flex-col gap-default p-default"
      onSubmit={(event) => {
        event.preventDefault();
        void onLink({ text }).then((isLinked) => {
          if (isLinked) {
            onDone();
          }
        });
      }}
    >
      <Input
        autoFocus
        value={text}
        placeholder="Paste a Figma frame link"
        aria-label="Figma frame link"
        aria-invalid={error !== null}
        aria-describedby={error === null ? undefined : ERROR_ID}
        onChange={(event) => {
          setText(event.target.value);
          onClearError();
        }}
      />
      <FieldError id={ERROR_ID} error={error} />
      <FormActions>
        <Button variant="ghost" size="xs" onClick={onDone}>
          Cancel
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
