import type { ReactNode } from 'react';
import { cn } from '../cn';
import { DISABLED } from '../disabledStyle';
import { FOCUS_RING } from '../focusRing';
import type { IconGlyph } from '../icons';
import { OptionalTooltip } from './OptionalTooltip';

export type SwitchProps = {
  readonly label?: ReactNode;
  readonly ariaLabel?: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly icons?: { readonly on: IconGlyph; readonly off: IconGlyph };
  readonly tooltip?: string;
  readonly onChange: (next: boolean) => void;
  readonly className?: string;
};

const ICON_PX = 10;

export const Switch = ({
  label,
  ariaLabel,
  checked,
  disabled,
  icons,
  tooltip,
  onChange,
  className,
}: SwitchProps) => {
  const hasIcons = icons !== undefined;
  const isDisabled = disabled === true;
  return (
    <OptionalTooltip content={tooltip}>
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
            'material-well relative shrink-0 rounded-full transition-colors',
            hasIcons ? 'h-5 w-9' : 'h-4 w-7',
            !isDisabled && hasIcons && 'bg-idle/40',
            !isDisabled && !hasIcons && checked && 'bg-primary',
            !isDisabled && !hasIcons && !checked && 'bg-idle',
            isDisabled && checked && 'bg-disabled-foreground',
            isDisabled && !checked && 'bg-fill',
          )}
          aria-hidden
        >
          {hasIcons ? (
            <span className="absolute inset-0.5 flex justify-between text-muted-foreground">
              <span className="flex size-4 items-center justify-center">
                <icons.off size={ICON_PX} />
              </span>
              <span className="flex size-4 items-center justify-center">
                <icons.on size={ICON_PX} />
              </span>
            </span>
          ) : null}
          <span
            data-switch-thumb=""
            data-checked={checked ? '' : undefined}
            className={cn(
              'switch-thumb material-rim absolute left-0.5 top-0.5 flex items-center justify-center rounded-full bg-background text-foreground shadow-sm',
              hasIcons ? 'size-4 [--switch-travel:1rem]' : 'size-3 [--switch-travel:0.75rem]',
            )}
          >
            {hasIcons ? (
              <>
                <icons.off
                  size={ICON_PX}
                  data-switch-glyph=""
                  data-shown={checked ? undefined : ''}
                />
                <icons.on
                  size={ICON_PX}
                  data-switch-glyph=""
                  data-shown={checked ? '' : undefined}
                />
              </>
            ) : null}
          </span>
        </span>
        {label}
      </button>
    </OptionalTooltip>
  );
};
