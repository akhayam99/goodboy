import { useEffect, useRef, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Search, X } from '../icons';
import { cn } from '../cn';
import { FLOATING_SURFACE } from '../floatingSurface';
import { ICON_SIZE } from '../iconSize';
import { useEscapeLayer } from '../useEscapeLayer';
import { IconButton } from './IconButton';

export type FindBarPlacement = 'window' | 'pane' | 'inline';

export type FindBarStepParams = {
  readonly isBackwards: boolean;
};

export type FindBarChangeParams = {
  readonly value: string;
};

export type FindBarKeyParams = {
  readonly event: KeyboardEvent<HTMLInputElement>;
};

export type FindBarProps = {
  readonly label: string;
  readonly placeholder: string;
  readonly value: string;
  readonly summary: string;
  readonly isSummaryMuted?: boolean;
  readonly isSummaryDanger?: boolean;
  readonly canStep: boolean;
  readonly placement: FindBarPlacement;
  readonly focusStep: number | null;
  readonly onChange: (params: FindBarChangeParams) => void;
  readonly onStep: (params: FindBarStepParams) => void;
  readonly onClose: () => void;
  readonly onKeyDown?: (params: FindBarKeyParams) => void;
};

const PLACEMENT_CLASSES = {
  window: 'fixed right-default top-12 z-popover',
  pane: 'absolute right-default top-default z-10',
  inline: 'relative',
} as const satisfies Record<FindBarPlacement, string>;

export const FindBar = ({
  label,
  placeholder,
  value,
  summary,
  isSummaryMuted = false,
  isSummaryDanger = false,
  canStep,
  placement,
  focusStep,
  onChange,
  onStep,
  onClose,
  onKeyDown,
}: FindBarProps) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEscapeLayer(onClose);

  useEffect(() => {
    if (focusStep === null) {
      return;
    }
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
  }, [focusStep]);

  const handleKeyDown = ({ event }: FindBarKeyParams) => {
    onKeyDown?.({ event });
    if (event.defaultPrevented) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      onStep({ isBackwards: event.shiftKey });
    }
  };

  return (
    <div
      role="search"
      aria-label={label}
      data-find-skip
      data-floating-layer={placement === 'window' ? '' : undefined}
      data-placement={placement}
      className={cn(
        FLOATING_SURFACE,
        'flex h-10 w-90 max-w-full items-center gap-tight px-default motion-safe:animate-popover-in rounded-full',
        PLACEMENT_CLASSES[placement],
      )}
    >
      <Search size={ICON_SIZE.control} aria-hidden className="shrink-0 text-faint-foreground" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        maxLength={200}
        onChange={(event) => onChange({ value: event.target.value })}
        onKeyDown={(event) => handleKeyDown({ event })}
        className="h-8 min-w-0 flex-1 bg-transparent text-ui text-foreground placeholder:text-faint-foreground focus-visible:outline-none"
      />
      <span
        role="status"
        aria-live="polite"
        className={cn(
          'min-w-14 shrink-0 whitespace-nowrap text-right text-meta tabular-nums text-foreground',
          isSummaryMuted && 'text-faint-foreground',
          isSummaryDanger && 'text-danger',
        )}
      >
        {summary}
      </span>
      <IconButton
        icon={ChevronUp}
        label="Previous match"
        shortcut="find.previous"
        variant="ghost"
        disabled={!canStep}
        onClick={() => onStep({ isBackwards: true })}
      />
      <IconButton
        icon={ChevronDown}
        label="Next match"
        shortcut="find.next"
        variant="ghost"
        disabled={!canStep}
        onClick={() => onStep({ isBackwards: false })}
      />
      <IconButton icon={X} label="Close find" variant="ghost" onClick={onClose} />
    </div>
  );
};
