import type { ReactNode } from 'react';
import { cn } from '../cn';
import { DISABLED } from '../disabledStyle';
import { FOCUS_RING } from '../focusRing';

export type SwitchProps = {
  readonly label?: ReactNode;
  readonly ariaLabel?: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly onChange: (next: boolean) => void;
  readonly className?: string;
};

export const Switch = ({
  label,
  ariaLabel,
  checked,
  disabled,
  onChange,
  className,
}: SwitchProps) => {
  const isDisabled = disabled === true;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex min-h-6 items-center gap-2 rounded-full px-2 py-1 text-meta transition-colors',
        FOCUS_RING,
        checked ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
        label === undefined && 'px-0',
        isDisabled && cn(DISABLED, 'hover:text-disabled-foreground'),
        className,
      )}
    >
      <span
        data-switch-track=""
        className={cn(
          'material-well relative h-4 w-7 shrink-0 rounded-full transition-colors',
          !isDisabled && checked && 'bg-primary',
          !isDisabled && !checked && 'bg-idle',
          isDisabled && checked && 'bg-disabled-foreground',
          isDisabled && !checked && 'bg-fill',
        )}
        aria-hidden
      >
        <span
          data-switch-thumb=""
          data-checked={checked ? '' : undefined}
          className="switch-thumb material-rim absolute left-0.5 top-0.5 size-3 rounded-full bg-background shadow-sm [--switch-travel:0.75rem]"
        />
      </span>
      {label}
    </button>
  );
};
