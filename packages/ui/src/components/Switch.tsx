import type { ReactNode } from 'react';
import { cn } from '../cn';
import { BUSY } from '../busyStyle';
import { busyClickOf } from '../busyClickOf';
import { busyKeyDownOf } from '../busyKeyDownOf';
import { DISABLED } from '../disabledStyle';
import { FOCUS_RING } from '../focusRing';

export type SwitchProps = {
  readonly label?: ReactNode;
  readonly ariaLabel?: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly isBusy?: boolean;
  readonly onChange: (next: boolean) => void;
  readonly className?: string;
};

export const Switch = ({
  label,
  ariaLabel,
  checked,
  disabled,
  isBusy = false,
  onChange,
  className,
}: SwitchProps) => {
  const isDisabled = disabled === true && !isBusy;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-busy={isBusy ? true : undefined}
      aria-disabled={isBusy ? true : undefined}
      disabled={isDisabled}
      onClick={busyClickOf({ isBusy, onClick: () => onChange(!checked) })}
      onKeyDown={busyKeyDownOf({ isBusy, onKeyDown: undefined })}
      className={cn(
        'inline-flex min-h-6 items-center gap-2 rounded-full px-2 py-1 text-meta transition-colors',
        FOCUS_RING,
        checked ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
        label === undefined && 'px-0',
        isDisabled && cn(DISABLED, 'hover:text-disabled-foreground'),
        isBusy && BUSY,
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
