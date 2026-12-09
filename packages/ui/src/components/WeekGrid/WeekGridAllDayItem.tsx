import { useRef } from 'react';
import { cn } from '../../cn';
import { SelectableRow } from '../SelectableRow';
import { StatusDot } from '../StatusDot';
import type { WeekGridAllDay, WeekGridSelectParams } from './types';

type Props = {
  readonly item: WeekGridAllDay;
  readonly isSelected: boolean;
  readonly onSelect: ((params: WeekGridSelectParams) => void) | null;
};

const ITEM_CLASSES =
  'h-5 w-full min-w-0 items-center gap-1 overflow-hidden rounded-md border px-2 text-left text-chip';

export const WeekGridAllDayItem = ({ item, isSelected, onSelect }: Props) => {
  const itemRef = useRef<HTMLLIElement>(null);
  const isQuiet = item.isQuiet === true;
  const look = cn(
    ITEM_CLASSES,
    isQuiet
      ? 'border-border-soft bg-subtle text-faint-foreground'
      : 'border-border-soft text-foreground',
    isSelected && 'border-primary',
  );
  const style = isQuiet
    ? undefined
    : { backgroundColor: `color-mix(in oklch, ${item.color} 16%, var(--color-background))` };
  const content = (
    <>
      <StatusDot tone="neutral" color={item.color} size="sm" />
      <span className={cn('min-w-0 truncate', item.isStruck === true && 'line-through')}>
        {item.title}
      </span>
    </>
  );
  if (onSelect === null) {
    return (
      <li data-week-all-day={item.key} aria-label={item.ariaLabel} className="flex min-w-0 flex-1">
        <div className={cn('flex', look)} style={style}>
          {content}
        </div>
      </li>
    );
  }
  return (
    <li
      ref={itemRef}
      data-week-all-day={item.key}
      className="flex min-w-0 flex-1 rounded-md"
      style={style}
    >
      <SelectableRow
        selected={isSelected}
        ariaLabel={item.ariaLabel}
        ariaCurrent={isSelected ? 'true' : undefined}
        className={cn(look, 'hover:border-border')}
        onClick={() => {
          if (itemRef.current !== null) {
            onSelect({ key: item.key, anchor: itemRef.current });
          }
        }}
      >
        {content}
      </SelectableRow>
    </li>
  );
};
