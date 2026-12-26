import { useId } from 'react';
import { Input } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly placeholder: string;
  readonly value: string;
  readonly type?: 'text' | 'email';
  readonly isLocked?: boolean;
  readonly shouldFocus?: boolean;
  readonly hint?: string | null;
  readonly onType: (value: string) => void;
  readonly onSettle?: () => void;
};

export const ConnectTextField = ({
  label,
  placeholder,
  value,
  type = 'text',
  isLocked = false,
  shouldFocus = false,
  hint = null,
  onType,
  onSettle,
}: Props) => {
  const id = useId();
  return (
    <div className="flex min-w-0 max-w-[var(--form)] flex-col gap-1">
      <label htmlFor={id} className="text-ui text-foreground">
        {label}
      </label>
      <Input
        id={id}
        type={type}
        size="md"
        autoFocus={shouldFocus}
        placeholder={placeholder}
        value={value}
        readOnly={isLocked}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => onType(event.target.value)}
        onBlur={onSettle}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            onSettle?.();
          }
        }}
      />
      {hint === null ? null : <p className="text-meta text-muted-foreground">{hint}</p>}
    </div>
  );
};
