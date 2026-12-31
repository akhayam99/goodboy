import { useEffect, useId, useRef, useState } from 'react';
import { Button, Input } from '@goodboy/ui';
import { pastedText } from '../pastedText';
import { NO_DICTATION } from '../../../shared/dictation/NO_DICTATION';
import { hasFieldFocus } from '../../../shared/utils/hasFieldFocus';

type Props = {
  readonly fieldId?: string;
  readonly label: string;
  readonly value: string;
  readonly isChecking: boolean;
  readonly isInvalid: boolean;
  readonly shouldFocus: boolean;
  readonly canPaste: boolean;
  readonly onType: (value: string) => void;
  readonly onPaste: (value: string) => void;
  readonly onEnter: () => void;
};

export const ConnectSecretField = ({
  fieldId,
  label,
  value,
  isChecking,
  isInvalid,
  shouldFocus,
  canPaste,
  onType,
  onPaste,
  onEnter,
}: Props) => {
  const ownId = useId();
  const id = fieldId ?? ownId;
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!shouldFocus) {
      return;
    }
    const focus = () => {
      if (!hasFieldFocus({ besides: field.current })) {
        field.current?.focus();
      }
    };
    focus();
    window.addEventListener('focus', focus);
    return () => window.removeEventListener('focus', focus);
  }, [shouldFocus]);

  const [isReading, setIsReading] = useState(false);

  const readClipboard = async (): Promise<void> => {
    setIsReading(true);
    const text = await pastedText();
    setIsReading(false);
    if (text === '') {
      field.current?.focus();
      return;
    }
    onPaste(text);
  };

  return (
    <div className="flex min-w-0 max-w-[var(--form)] items-center gap-tight">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Input
        {...NO_DICTATION}
        id={id}
        ref={field}
        data-connect-secret=""
        type="password"
        size="md"
        placeholder={`Paste the ${label}`}
        value={value}
        readOnly={isChecking}
        aria-invalid={isInvalid}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => onType(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onEnter();
          }
        }}
      />
      {canPaste ? (
        <Button
          size="md"
          className="shrink-0"
          isBusy={isReading}
          onClick={() => void readClipboard()}
        >
          Paste
        </Button>
      ) : null}
    </div>
  );
};
