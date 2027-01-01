import { useId } from 'react';
import { Input } from '@goodboy/ui';

type ChangeParams = {
  readonly value: string;
};

type Props = {
  readonly label: string;
  readonly value: string;
  readonly isDisabled: boolean;
  readonly onChange: (params: ChangeParams) => void;
  readonly placeholder?: string;
  readonly hint?: string;
};

export const LabeledInput = ({ label, value, isDisabled, onChange, placeholder, hint }: Props) => {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-tight">
      <label htmlFor={id} className="text-meta text-foreground">
        {label}
      </label>
      <Input
        id={id}
        value={value}
        disabled={isDisabled}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => onChange({ value: event.target.value })}
      />
      {hint === undefined ? null : <span className="text-meta text-muted-foreground">{hint}</span>}
    </div>
  );
};
