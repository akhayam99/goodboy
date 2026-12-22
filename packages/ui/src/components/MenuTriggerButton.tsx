import type { MouseEvent, ReactNode } from 'react';
import { cn } from '../cn';
import { BUSY } from '../busyStyle';
import { busyClickOf } from '../busyClickOf';
import { busyKeyDownOf } from '../busyKeyDownOf';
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
        onClick={busyClickOf({ isBusy, onClick })}
        onKeyDown={busyKeyDownOf({ isBusy, onKeyDown: undefined })}
        aria-busy={isBusy ? true : undefined}
        aria-disabled={isBusy ? true : undefined}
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
