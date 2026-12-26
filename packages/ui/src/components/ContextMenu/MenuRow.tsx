import type { KeyboardEvent, Ref } from 'react';
import { ChevronRight, SquareArrowOutUpRight } from '../../icons';
import { cn } from '../../cn';
import { BUSY_FLUSH } from '../../busyStyle';
import { OptionalTooltip } from '../OptionalTooltip';
import { tintClasses } from '../../tint';
import { hasSubmenu } from './hasSubmenu';
import { isDestroyingLabel } from './isDestroyingLabel';
import type { MenuItemEntry } from './menuTypes';
import { ICON_SIZE } from '../../iconSize';

const dangerTint = tintClasses('danger');

type Props = {
  readonly entry: MenuItemEntry;
  readonly isExpanded: boolean;
  readonly hasIcon?: boolean;
  readonly rowRef?: Ref<HTMLButtonElement>;
  readonly onActivate: () => void;
  readonly onHover: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
};

export const MenuRow = ({
  entry,
  isExpanded,
  hasIcon = true,
  rowRef,
  onActivate,
  onHover,
  onKeyDown,
}: Props) => {
  const Icon = entry.icon;
  const isBlocked = entry.blockedReason != null || entry.isDisabled === true;
  const isBusy = entry.isBusy === true;
  const isDestructive = entry.isDestructive === true || isDestroyingLabel({ label: entry.label });
  const hasChoices = hasSubmenu({ entry });
  const detail = entry.description ?? null;
  return (
    <OptionalTooltip content={entry.tooltip ?? entry.blockedReason} side="right">
      <button
        ref={rowRef}
        type="button"
        role="menuitem"
        tabIndex={-1}
        data-menu-label={entry.label}
        aria-label={entry.ariaLabel ?? undefined}
        aria-busy={isBusy || undefined}
        aria-disabled={isBlocked || isBusy || undefined}
        aria-haspopup={hasChoices ? 'menu' : undefined}
        aria-expanded={hasChoices ? isExpanded : undefined}
        aria-description={entry.blockedReason ?? undefined}
        onClick={onActivate}
        onMouseEnter={() => {
          onHover();
          entry.onActive?.();
        }}
        onFocus={entry.onActive}
        onMouseLeave={entry.onInactive}
        onBlur={entry.onInactive}
        onKeyDown={onKeyDown}
        className={cn(
          'flex w-full gap-2 rounded-sm px-2 text-left focus-visible:outline-none motion-safe:transition-colors',
          detail === null ? 'items-center py-2' : 'items-start py-2',
          isBlocked
            ? 'cursor-not-allowed text-disabled-foreground focus:bg-hover'
            : isDestructive
              ? cn(dangerTint.text, dangerTint.hoverBg, dangerTint.hoverText, 'focus:bg-hover')
              : 'text-foreground hover:bg-hover focus:bg-hover',
          (isExpanded || entry.isActive === true) && 'bg-hover',
          isBusy && BUSY_FLUSH,
        )}
      >
        {hasIcon && Icon !== undefined ? (
          <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden>
            <Icon
              size={ICON_SIZE.row}
              aria-hidden
              className={cn(
                isBlocked
                  ? 'text-disabled-foreground'
                  : isDestructive
                    ? dangerTint.icon
                    : (entry.iconClassName ?? 'text-faint-foreground'),
              )}
            />
          </span>
        ) : null}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{entry.label}</span>
          {detail === null ? null : (
            <span className="line-clamp-3 text-meta text-faint-foreground">{detail}</span>
          )}
        </span>
        {entry.hint == null ? null : (
          <kbd className="shrink-0 text-meta text-faint-foreground">{entry.hint}</kbd>
        )}
        {entry.isExternal === true ? (
          <SquareArrowOutUpRight
            size={ICON_SIZE.row}
            aria-hidden
            className="shrink-0 text-faint-foreground"
          />
        ) : null}
        {hasChoices ? (
          <ChevronRight
            size={ICON_SIZE.row}
            aria-hidden
            className="shrink-0 text-faint-foreground"
          />
        ) : null}
      </button>
    </OptionalTooltip>
  );
};
