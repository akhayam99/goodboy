import { FieldRow, Input } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly placeholder: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly type?: 'text' | 'email' | 'password';
  readonly isDisabled?: boolean;
  readonly shouldAutoFocus?: boolean;
};

export const StepField = ({
  label,
  placeholder,
  value,
  onChange,
  type = 'text',
  isDisabled = false,
  shouldAutoFocus = false,
}: Props) => (
  <FieldRow label={label} layout="stacked" className="py-0">
    <Input
      type={type}
      autoFocus={shouldAutoFocus}
      placeholder={placeholder}
      value={value}
      disabled={isDisabled}
      onChange={(event) => onChange(event.target.value)}
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
    />
  </FieldRow>
);
