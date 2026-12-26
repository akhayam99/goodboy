import { ChevronRight } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, SelectableRow, SIDEBAR_TEXT_ROW_CLASS } from '@goodboy/ui';
import { FINISHED_ROW_ID } from './finishedRowId';

type Props = {
  readonly count: number;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const FinishedRow = ({ count, isOpen, onToggle }: Props) => (
  <SelectableRow
    selected={false}
    isExpanded={isOpen}
    dataAttributes={{ 'data-shell-rail-item': FINISHED_ROW_ID }}
    onClick={onToggle}
    className={cn(SIDEBAR_TEXT_ROW_CLASS, 'text-faint-foreground')}
  >
    <span className="min-w-0 flex-1 truncate tabular-nums">{count} finished</span>
    <ChevronRight
      size={ICON_SIZE.mark}
      aria-hidden
      className={cn('shrink-0', isOpen && 'rotate-90')}
    />
  </SelectableRow>
);
