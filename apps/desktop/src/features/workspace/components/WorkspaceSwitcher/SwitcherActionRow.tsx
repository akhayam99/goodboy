import type { IconGlyph } from '@goodboy/ui/icons';
import { ICON_SIZE, SelectableRow, cn } from '@goodboy/ui';
import { SWITCHER_ROW } from './switcherRowClass';

type Props = {
  readonly id: string;
  readonly icon: IconGlyph;
  readonly label: string;
  readonly isActive: boolean;
  readonly onFocus: () => void;
  readonly onSelect: () => void;
};

export const SwitcherActionRow = ({
  id,
  icon: Icon,
  label,
  isActive,
  onFocus,
  onSelect,
}: Props) => (
  <SelectableRow
    selected={false}
    tabIndex={isActive ? 0 : -1}
    onFocus={onFocus}
    onClick={onSelect}
    dataAttributes={{ 'data-switcher-target': id }}
    className={cn(SWITCHER_ROW, isActive && 'bg-hover')}
  >
    <span className="flex size-5 shrink-0 items-center justify-center">
      <Icon size={ICON_SIZE.row} aria-hidden />
    </span>
    <span className="min-w-0 flex-1 truncate">{label}</span>
  </SelectableRow>
);
