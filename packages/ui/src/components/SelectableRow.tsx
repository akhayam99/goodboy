import { OptionalTooltip } from './OptionalTooltip';
import type { TooltipSide } from './Tooltip';
import type {
  AriaAttributes,
  KeyboardEventHandler,
  MouseEvent,
  MouseEventHandler,
  PointerEvent,
  ReactNode,
} from 'react';
import { cn } from '../cn';
import { DISABLED } from '../disabledStyle';
import { ROW_INTERACTIVE } from '../rowInteractive';
import { PLACE_ROW_CLASSES, SELECTED_ROW_CLASSES } from '../selectedRow';
import { selectedIconClass } from '../selectedIcon';
import type { Tone } from '../tint';

export type SelectableRowProps = {
  readonly selected: boolean;
  readonly selectedLook?: 'row' | 'place';
  readonly children: ReactNode;
  readonly onClick?: () => void;
  readonly onClickEvent?: (event: MouseEvent<HTMLButtonElement>) => void;
  readonly onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
  readonly ariaCurrent?: AriaAttributes['aria-current'];
  readonly ariaLabel?: string;
  readonly title?: string;
  readonly shortcut?: string;
  readonly tooltipSide?: TooltipSide;
  readonly isPressed?: boolean;
  readonly testId?: string;
  readonly id?: string;
  readonly role?: 'option' | 'radio' | 'checkbox';
  readonly ariaSelected?: boolean;
  readonly isChecked?: boolean;
  readonly isDisabled?: boolean;
  readonly isExpanded?: boolean;
  readonly ariaControls?: string;
  readonly onFocus?: () => void;
  readonly tabIndex?: number;
  readonly className?: string;
  readonly selectedIconTone?: Tone;
  readonly ariaHasPopup?: 'dialog' | 'menu';
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string | boolean | undefined>>;
  readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
  readonly menu?: {
    readonly onContextMenu: MouseEventHandler<HTMLElement>;
    readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
  };
};

const ROW_CLASSES = cn(
  'flex w-full rounded-md text-left text-muted-foreground hover:text-foreground',
  ROW_INTERACTIVE,
);

const SELECTED_LOOK = {
  row: SELECTED_ROW_CLASSES,
  place: PLACE_ROW_CLASSES,
} as const satisfies Record<NonNullable<SelectableRowProps['selectedLook']>, string>;

export const SelectableRow = ({
  selected,
  selectedLook = 'row',
  children,
  onClick,
  onClickEvent,
  onPointerDown,
  ariaCurrent,
  ariaLabel,
  title,
  shortcut,
  tooltipSide,
  isPressed,
  testId,
  id,
  role,
  ariaSelected,
  isChecked,
  isDisabled = false,
  isExpanded,
  ariaControls,
  onFocus,
  tabIndex,
  className,
  selectedIconTone,
  ariaHasPopup,
  dataAttributes,
  onKeyDown,
  menu,
}: SelectableRowProps) => {
  return (
    <OptionalTooltip
      content={title}
      shortcut={shortcut}
      side={tooltipSide}
      {...(isDisabled && { anchorClassName: 'w-full' })}
    >
      <button
        type="button"
        id={id}
        data-testid={testId}
        data-selected={selected}
        aria-current={ariaCurrent}
        aria-pressed={isPressed}
        aria-label={ariaLabel}
        role={role}
        aria-selected={ariaSelected}
        aria-checked={isChecked}
        {...(isDisabled && { disabled: true })}
        aria-expanded={isExpanded}
        aria-controls={ariaControls}
        onFocus={onFocus}
        aria-haspopup={ariaHasPopup}
        {...dataAttributes}
        data-icon-tone={selected && selectedIconTone !== undefined ? selectedIconTone : undefined}
        tabIndex={tabIndex}
        onClick={onClickEvent ?? onClick}
        onPointerDown={onPointerDown}
        onContextMenu={menu?.onContextMenu}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (onKeyDown === undefined || !event.defaultPrevented) {
            menu?.onKeyDown(event);
          }
        }}
        className={cn(
          ROW_CLASSES,
          SELECTED_LOOK[selectedLook],
          isDisabled && DISABLED,
          selected &&
            selectedIconTone !== undefined &&
            selectedIconClass({ tone: selectedIconTone }),
          className,
        )}
      >
        {children}
      </button>
    </OptionalTooltip>
  );
};
