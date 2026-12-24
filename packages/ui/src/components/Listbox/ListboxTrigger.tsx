import type { KeyboardEvent, ReactNode, Ref } from 'react';
import { ChevronDown } from '../../icons';
import { cn } from '../../cn';
import { BUSY, BUSY_ON_EDGE } from '../../busyStyle';
import { busyClickOf } from '../../busyClickOf';
import { busyKeyDownOf } from '../../busyKeyDownOf';
import { FOCUS_RING } from '../../focusRing';
import { chipClasses } from '../Chip';
import { Tooltip } from '../Tooltip';
import type { ListboxSize, ListboxTriggerVariant } from './listboxTypes';
import { ICON_SIZE } from '../../iconSize';

export type ListboxTriggerProps = {
  readonly variant: ListboxTriggerVariant;
  readonly size: ListboxSize;
  readonly isOpen: boolean;
  readonly disabled: boolean;
  readonly isBusy?: boolean;
  readonly isBlock: boolean;
  readonly id?: string;
  readonly testId?: string;
  readonly errorId?: string | undefined;
  readonly value: string;
  readonly ariaLabel?: string;
  readonly listboxId: string;
  readonly activeDescendant?: string;
  readonly buttonRef: Ref<HTMLButtonElement>;
  readonly className?: string;
  readonly tooltip?: string;
  readonly children: ReactNode;
  readonly onClick: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
};

const FIELD_SIZE: Record<ListboxSize, string> = {
  sm: 'h-7 px-2 text-ui',
  md: 'h-8 px-3 text-ui',
};

const QUIET_SIZE: Record<ListboxSize, string> = {
  sm: 'h-6 px-2 text-meta',
  md: 'h-7 px-2 text-body',
};

const variantClasses = ({
  variant,
  size,
  isOpen,
  disabled,
}: Pick<ListboxTriggerProps, 'variant' | 'size' | 'isOpen' | 'disabled'>): string => {
  if (variant === 'chip') {
    return cn(chipClasses({ tone: 'neutral', isInteractive: true, kind: 'reference' }), 'max-w-72');
  }
  if (variant === 'quiet') {
    return cn(
      'gap-1 rounded-full',
      QUIET_SIZE[size],
      disabled
        ? 'text-disabled-foreground'
        : 'text-muted-foreground hover:bg-hover hover:text-foreground',
      isOpen && 'bg-hover text-foreground',
    );
  }
  return cn(
    'gap-2 rounded-md border bg-transparent',
    FIELD_SIZE[size],
    disabled
      ? 'border-border-soft text-disabled-foreground'
      : 'border-border-control text-foreground hover:border-border-strong',
    isOpen && 'border-border-strong',
  );
};

export const ListboxTrigger = ({
  variant,
  size,
  isOpen,
  disabled,
  isBusy = false,
  isBlock,
  id,
  testId,
  errorId,
  value,
  ariaLabel,
  listboxId,
  activeDescendant,
  buttonRef,
  className,
  tooltip,
  children,
  onClick,
  onKeyDown,
}: ListboxTriggerProps) => {
  const button = (
    <button
      ref={buttonRef}
      id={id}
      data-testid={testId}
      data-value={value}
      type="button"
      role="combobox"
      aria-label={ariaLabel}
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      aria-controls={isOpen ? listboxId : undefined}
      aria-activedescendant={activeDescendant}
      aria-invalid={errorId === undefined ? undefined : true}
      aria-describedby={errorId}
      aria-busy={isBusy ? true : undefined}
      aria-disabled={isBusy ? true : undefined}
      disabled={disabled}
      onClick={busyClickOf({ isBusy, onClick })}
      onKeyDown={busyKeyDownOf({ isBusy, onKeyDown })}
      className={cn(
        'min-w-0 items-center text-left motion-safe:transition-colors disabled:cursor-not-allowed',
        FOCUS_RING,
        isBlock ? 'flex w-full' : 'inline-flex',
        variantClasses({ variant, size, isOpen, disabled }),
        isBusy && (variant === 'field' ? BUSY_ON_EDGE : BUSY),
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate">{children}</span>
      <ChevronDown
        size={ICON_SIZE.row}
        aria-hidden
        className={cn(
          'shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:duration-quick',
          isOpen && 'rotate-180',
        )}
      />
    </button>
  );
  return tooltip === undefined ? (
    button
  ) : (
    <Tooltip content={tooltip} isSuppressed={isOpen} anchorClassName="min-w-0 max-w-full">
      {button}
    </Tooltip>
  );
};
