import { useEffect, type ReactNode } from 'react';
import { cn } from '../../cn';
import { FOCUS_RING } from '../../focusRing';
import { useDropdown } from '../../useDropdown';
import { AnchoredPopover } from '../AnchoredPopover';
import { OptionalTooltip } from '../OptionalTooltip';
import type { WeekGridMoreRenderParams } from './types';

type Props = {
  readonly count: number;
  readonly dayKey: string;
  readonly keys: ReadonlyArray<string>;
  readonly ariaLabel: string;
  readonly names: string;
  readonly width: number;
  readonly renderMore: ((params: WeekGridMoreRenderParams) => ReactNode) | null;
};

const POPOVER_WIDTH_CLASS = 'w-82';
const POPOVER_WIDTH_PX = 328;
const POPOVER_HEIGHT_PX = 340;

const PILL_CLASSES =
  'flex h-5 w-full items-center justify-center rounded-md text-chip tabular-nums transition-colors duration-quick';

export const WeekGridMoreButton = ({
  count,
  dayKey,
  keys,
  ariaLabel,
  names,
  width,
  renderMore,
}: Props) => {
  const dropdown = useDropdown({
    width: POPOVER_WIDTH_CLASS,
    expectedWidth: POPOVER_WIDTH_PX,
    expectedHeight: POPOVER_HEIGHT_PX,
    align: 'start',
  });
  const { open: isOpen, close } = dropdown;
  useEffect(() => close, [close]);
  if (renderMore === null) {
    return (
      <OptionalTooltip content={names} anchorClassName="w-full">
        <span
          role="img"
          aria-label={ariaLabel}
          className={cn(PILL_CLASSES, 'bg-subtle text-muted-foreground')}
          style={{ width }}
        >
          {`+${count}`}
        </span>
      </OptionalTooltip>
    );
  }
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={ariaLabel}
      anchorClassName="w-full"
      trigger={
        <OptionalTooltip content={isOpen ? null : names} anchorClassName="w-full">
          <button
            type="button"
            aria-label={ariaLabel}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            data-open={isOpen ? '' : undefined}
            className={cn(
              PILL_CLASSES,
              FOCUS_RING,
              isOpen
                ? 'bg-primary-solid text-on-primary'
                : 'bg-subtle text-foreground hover:bg-hover',
            )}
            style={{ width }}
            onClick={dropdown.toggle}
          >
            {`+${count}`}
          </button>
        </OptionalTooltip>
      }
    >
      {renderMore({ dayKey, keys, close })}
    </AnchoredPopover>
  );
};
