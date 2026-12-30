import { Button, Input } from '@goodboy/ui';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { pastedText } from '../../../connect/pastedText';
import { NO_DICTATION } from '../../../../shared/dictation/NO_DICTATION';

type Props = {
  readonly label: string;
  readonly typed: RefObject<string>;
  readonly isTrying: boolean;
  readonly isInvalid: boolean;
  readonly onType: (value: string) => void;
  readonly onEnter: () => void;
};

type FillParams = { readonly value: string };

export const MailPasswordField = ({
  label,
  typed,
  isTrying,
  isInvalid,
  onType,
  onEnter,
}: Props) => {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [isReading, setIsReading] = useState(false);

  const fill = ({ value }: FillParams): void => {
    if (field.current !== null) {
      field.current.value = value;
    }
  };

  useEffect(() => {
    fill({ value: typed.current });
    const focus = () => field.current?.focus();
    window.addEventListener('focus', focus);
    return () => window.removeEventListener('focus', focus);
  }, [typed]);

  const paste = async (): Promise<void> => {
    setIsReading(true);
    const text = await pastedText();
    setIsReading(false);
    field.current?.focus();
    if (text !== '' && field.current !== null) {
      fill({ value: text });
      onType(text);
    }
  };

  return (
    <div className="flex w-full min-w-0 max-w-[var(--form)] items-center gap-tight">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Input
        {...NO_DICTATION}
        id={id}
        ref={field}
        type="password"
        size="md"
        placeholder={label}
        readOnly={isTrying}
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
      <Button
        size="md"
        variant="secondary"
        className="shrink-0"
        isBusy={isReading}
        disabled={isTrying}
        onClick={() => void paste()}
      >
        Paste
      </Button>
    </div>
  );
};
