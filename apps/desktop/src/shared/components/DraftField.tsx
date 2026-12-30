import { useId } from 'react';
import { FieldError, Textarea, fieldErrorAriaOf } from '@goodboy/ui';

type ChangeParams = {
  readonly text: string;
};

type Props = {
  readonly label: string;
  readonly isLabelShown?: boolean;
  readonly value: string;
  readonly minRows: number;
  readonly maxRows: number;
  readonly isDisabled?: boolean;
  readonly isAutoFocused?: boolean;
  readonly error?: string | null;
  readonly onChange: (params: ChangeParams) => void;
};

export const DraftField = ({
  label,
  isLabelShown = false,
  value,
  minRows,
  maxRows,
  isDisabled = false,
  isAutoFocused = false,
  error = null,
  onChange,
}: Props) => {
  const id = useId();
  const errorId = `${id}-error`;
  const field = (
    <Textarea
      id={id}
      aria-label={isLabelShown ? undefined : label}
      autoGrow
      autoFocus={isAutoFocused}
      minRows={minRows}
      maxRows={maxRows}
      value={value}
      disabled={isDisabled}
      {...fieldErrorAriaOf({ id: errorId, error })}
      onChange={(event) => onChange({ text: event.target.value })}
    />
  );
  if (!isLabelShown) {
    return field;
  }
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-meta text-muted-foreground">
        {label}
      </label>
      {field}
      <FieldError id={errorId} error={error} />
    </div>
  );
};
