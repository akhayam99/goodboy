import type { ReactNode } from 'react';
import { Check, Minus } from '../icons';
import { cn } from '../cn';
import { FOCUS_RING } from '../focusRing';
import { ICON_SIZE, ICON_WEIGHT } from '../iconSize';

export type CheckboxLook = 'square' | 'round';

export type CheckboxProps = {
  readonly label?: ReactNode;
  readonly checked: boolean;
  readonly indeterminate?: boolean;
  readonly disabled?: boolean;
  readonly onChange: (next: boolean) => void;
  readonly ariaLabel?: string;
  readonly id?: string;
  readonly className?: string;
  readonly look?: CheckboxLook;
};

const LOOK_CLASSES = {
  square:
    'size-4 rounded-sm border-border-control bg-background checked:border-primary-solid checked:bg-primary-solid',
  round:
    'size-4.5 border-faint-foreground bg-transparent hover:border-success checked:border-success-solid checked:bg-success-solid rounded-full',
} as const satisfies Record<CheckboxLook, string>;

export const Checkbox = ({
  label,
  checked,
  indeterminate,
  disabled,
  onChange,
  ariaLabel,
  id,
  className,
  look = 'square',
}: CheckboxProps) => (
  <label
    className={cn(
      'inline-flex items-center gap-1 text-meta text-foreground',
      disabled ? 'cursor-not-allowed text-disabled-foreground' : 'cursor-pointer',
      className,
    )}
  >
    <span
      data-slot="checkbox-hit-area"
      className="relative inline-flex size-6 shrink-0 items-center justify-center"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.target.checked)}
        ref={(el) => {
          if (el != null) {
            el.indeterminate = indeterminate === true;
          }
        }}
        className={cn(
          'peer cursor-pointer appearance-none border transition-colors',
          LOOK_CLASSES[look],
          FOCUS_RING,
          'disabled:cursor-not-allowed',
          indeterminate === true && 'border-primary-solid bg-primary-solid',
          !checked && indeterminate !== true && 'disabled:bg-fill',
        )}
      />
      {checked && indeterminate !== true ? (
        <Check
          size={ICON_SIZE.row}
          weight={ICON_WEIGHT.check}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-on-primary"
        />
      ) : null}
      {indeterminate === true ? (
        <Minus
          size={ICON_SIZE.row}
          weight={ICON_WEIGHT.check}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-on-primary"
        />
      ) : null}
    </span>
    {label}
  </label>
);
