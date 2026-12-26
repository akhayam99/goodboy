import { cn } from '../../cn';
import { ICON_SIZE } from '../../iconSize';
import { tintClasses } from '../../tint';
import { SelectableRow } from '../SelectableRow';
import { SidebarMark } from './SidebarMark';
import { SIDEBAR_ROW_CLASS } from './sidebarRowClass';
import type { ShellRailItemProps } from './shellRailItemProps';

const isMarkShown = ({ mark }: Pick<ShellRailItemProps, 'mark'>): boolean =>
  mark != null && (mark.kind !== 'count' || mark.count > 0);

export const SidebarRow = ({
  id,
  icon: Icon,
  leading,
  label,
  word = label,
  mark = null,
  tone,
  shortcut,
  tooltip,
  isExpanded,
  hasPopup,
  isCurrent = false,
  isStandIn = false,
  canReselect = false,
  isPressed,
  isQuiet = false,
  tint,
  isEdged = false,
  isBreathing = false,
  onSelect,
}: ShellRailItemProps) => {
  const isLit = isCurrent || isPressed === true;
  const isInert = isCurrent && !canReselect;
  const currentSign = isStandIn ? 'true' : 'page';
  const tinted = tint === undefined ? null : tintClasses(tint);
  const name = mark !== null && isMarkShown({ mark }) ? `${label}, ${mark.name}` : label;
  return (
    <SelectableRow
      selected={isLit}
      selectedLook={isCurrent ? 'place' : 'row'}
      ariaLabel={name}
      ariaCurrent={isCurrent ? currentSign : undefined}
      isPressed={isPressed}
      isExpanded={isExpanded}
      ariaHasPopup={hasPopup}
      title={tooltip}
      shortcut={shortcut}
      tooltipSide="right"
      {...(!isCurrent && { selectedIconTone: tone })}
      dataAttributes={{
        'data-shell-rail-item': id,
        'data-tint': tint,
        'data-edged': isEdged ? '' : undefined,
      }}
      {...(!isInert && { onClick: onSelect })}
      className={cn(
        SIDEBAR_ROW_CLASS,
        isInert && 'cursor-default',
        isQuiet && !isLit && 'text-faint-foreground',
        tinted !== null && !isLit && [tinted.bg, tinted.text],
        tinted !== null && isEdged && ['ring-1', tinted.ring],
        isBreathing && 'motion-safe:animate-arrival-breath',
      )}
    >
      <span className="flex size-5 shrink-0 items-center justify-center">
        {leading ?? <Icon size={ICON_SIZE.row} aria-hidden />}
      </span>
      <span className="min-w-0 flex-1 truncate">{word}</span>
      <SidebarMark mark={mark} />
    </SelectableRow>
  );
};
