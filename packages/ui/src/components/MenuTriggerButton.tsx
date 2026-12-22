import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { cn } from '../cn';
import { BUSY } from '../busyStyle';
import { FOCUS_RING } from '../focusRing';
import { Tooltip } from './Tooltip';

export type MenuTriggerSize = 'compact' | 'control';

const DEFAULT_TOOLTIP = 'More actions';

const TRIGGER_SIZE: Record<MenuTriggerSize, string> = { compact: 'size-6', control: 'size-7' };

type Props = {
  readonly label: string;
  readonly tooltip?: string;
  readonly isOpen: boolean;
  readonly size?: MenuTriggerSize;
  readonly disabled?: boolean;
  readonly isBusy?: boolean;
  readonly className?: string;
  readonly onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  readonly children: ReactNode;
};

type ArrowParams = {
  readonly event: KeyboardEvent<HTMLButtonElement>;
  readonly isOpen: boolean;
};

const opensOnArrow = ({ event, isOpen }: ArrowParams) => {
  if (isOpen || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) {
    return;
  }
  event.preventDefault();
  event.currentTarget.click();
};

export const MenuTriggerButton = ({
  label,
  tooltip,
  isOpen,
  size = 'compact',
  disabled = false,
  isBusy = false,
  className,
  onClick,
  children,
}: Props) => {
  return (
    <Tooltip content={tooltip ?? DEFAULT_TOOLTIP} anchorClassName="shrink-0" isSuppressed={isOpen}>
      <button
        type="button"
        onClick={onClick}
        onKeyDown={(event) => opensOnArrow({ event, isOpen })}
        aria-busy={isBusy ? true : undefined}
        disabled={disabled && !isBusy}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        data-size={size}
        className={cn(
          'shrink-0 motion-safe:transition-colors',
          'inline-flex items-center justify-center rounded-full',
          FOCUS_RING,
          TRIGGER_SIZE[size],
          disabled && !isBusy
            ? 'cursor-not-allowed text-faint-foreground'
            : 'text-faint-foreground hover:bg-hover hover:text-foreground',
          isOpen && 'bg-selected text-foreground',
          isBusy && BUSY,
          className,
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
};
