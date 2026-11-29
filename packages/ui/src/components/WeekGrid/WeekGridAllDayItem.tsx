import { cn } from '../../cn';
import { SelectableRow } from '../SelectableRow';
import { StatusDot } from '../StatusDot';
import type { WeekGridAllDay } from './types';

type Props = {
  readonly item: WeekGridAllDay;
  readonly isSelected: boolean;
  readonly onSelect: ((key: string) => void) | null;
};

const ITEM_CLASSES =
  'flex min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-md px-2 py-0.5 text-left text-chip';

export const WeekGridAllDayItem = ({ item, isSelected, onSelect }: Props) => {
  const look = cn(
    ITEM_CLASSES,
    item.isQuiet === true
      ? 'border border-border-soft text-faint-foreground'
      : 'border border-border-soft bg-elevated text-foreground',
  );
  const content = (
    <>
      <StatusDot tone="neutral" color={item.color} size="sm" />
      <span className="min-w-0 truncate">{item.title}</span>
    </>
  );
  if (onSelect === null) {
    return (
      <li data-week-all-day={item.key} aria-label={item.ariaLabel} className={look}>
        {content}
      </li>
    );
  }
  return (
    <li data-week-all-day={item.key} className="flex min-w-0">
      <SelectableRow
        selected={isSelected}
        ariaLabel={item.ariaLabel}
        ariaCurrent={isSelected ? 'true' : undefined}
        onClick={() => onSelect(item.key)}
        className={cn(look, 'hover:border-border')}
      >
        {content}
      </SelectableRow>
    </li>
  );
};
