import { OptionalTooltip } from './OptionalTooltip';
import { Fragment, useId, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { X, type IconGlyph } from '../icons';
import { cn } from '../cn';
import { DISABLED } from '../disabledStyle';
import { FOCUS_RING } from '../focusRing';
import { ICON_SIZE } from '../iconSize';
import { tintClasses, type Tone } from '../tint';
import { ChoiceCards } from './ChoiceCards';
import { IconButton } from './IconButton';
import { tabBadgeOf } from './tabBadgeOf';
import { moveTabFocus } from './tabListKeys';
import { segmentTabClassName } from '../segmentTabClassName';
import { useTabFill } from './PageTabs/useTabFill';

export type SegmentedTabOption<T extends string = string> = {
  readonly value: T;
  readonly label: string;
  readonly ariaLabel?: string;
  readonly icon?: IconGlyph;
  readonly glyph?: ReactNode;
  readonly hint?: string;
  readonly tooltip?: string;
  readonly badge?: ReactNode;
  readonly disabled?: boolean;
  readonly accent?: string;
  readonly tone?: Tone;
  readonly handleKey?: string;
  readonly isIconOnly?: boolean;
  readonly onClose?: () => void;
  readonly node?: (params: SegmentNodeParams) => ReactNode;
};

export type SegmentNodeParams = {
  readonly isActive: boolean;
  readonly handleKey: string | undefined;
  readonly select: () => void;
};

export type SegmentedTabsSize = 'xs' | 'sm' | 'md';

export type Props<T extends string = string> = {
  readonly options: ReadonlyArray<SegmentedTabOption<T>>;
  readonly value: T | null;
  readonly onChange: (value: T) => void;
  readonly size?: SegmentedTabsSize;
  readonly variant?: 'pill' | 'card';
  readonly ariaLabel: string;
  readonly className?: string;
  readonly fill?: boolean;
};

export const SEGMENTED_FRAME_CLASSES = {
  xs: 'h-7',
  sm: 'h-8',
} as const satisfies Record<'xs' | 'sm', string>;

type TabIdParams = {
  readonly value: string;
};

const GLYPH = {
  xs: ICON_SIZE.row,
  sm: ICON_SIZE.control,
} as const satisfies Record<'xs' | 'sm', number>;

export const SegmentedTabs = <T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  variant = 'pill',
  ariaLabel,
  className,
  fill = false,
}: Props<T>) => {
  const tablistRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const segmentFill = useTabFill({
    tablistRef,
    viewportRef: tablistRef,
    selectedValue: value,
    signature: options.map((option) => `${option.value}|${option.label}`).join('\n'),
  });

  if (variant === 'card') {
    return (
      <ChoiceCards
        options={options}
        value={value}
        onChange={onChange}
        ariaLabel={ariaLabel}
        className={className}
      />
    );
  }

  const step = size === 'xs' ? 'xs' : 'sm';
  const focusIndex =
    value === null
      ? Math.max(
          0,
          options.findIndex((option) => option.disabled !== true),
        )
      : options.findIndex((option) => option.value === value);
  const gridStyle: CSSProperties | undefined = fill
    ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
    : undefined;
  const hasNodes = options.some((option) => option.node !== undefined);
  const hasCloses = options.some((option) => option.onClose !== undefined);
  const isOwnedList = hasNodes || hasCloses;
  const isSliding = !hasNodes && options.every((option) => option.accent == null);
  const slide = isSliding ? segmentFill.fill : null;
  const tabIdOf = ({ value }: TabIdParams): string => `${baseId}-${value}`;
  const ownedIds = options
    .filter((option) => option.node === undefined)
    .map((option) => tabIdOf({ value: option.value }));

  return (
    <div
      ref={tablistRef}
      role={isOwnedList ? undefined : 'tablist'}
      aria-label={isOwnedList ? undefined : ariaLabel}
      data-size={step}
      className={cn(
        'material-well relative gap-0.5 rounded-md bg-fill p-0.5 in-data-[material=glass]:rounded-full',
        SEGMENTED_FRAME_CLASSES[step],
        fill ? 'grid w-full' : 'inline-flex w-fit items-center',
        className,
      )}
      style={gridStyle}
    >
      {slide === null ? null : (
        <span
          aria-hidden
          data-slot="segment-fill"
          data-animated={segmentFill.isAnimated}
          style={{ translate: `${slide.left}px 0`, width: slide.width }}
          className="pointer-events-none absolute inset-y-0.5 left-0 flex data-[animated=true]:transition-[translate,width] data-[animated=true]:duration-settle data-[animated=true]:ease-settle"
        >
          <span className="material-lens flex-1 rounded-sm border border-border bg-segment-active in-data-[material=glass]:rounded-full" />
        </span>
      )}
      {isOwnedList && ownedIds.length > 0 ? (
        <div
          role="tablist"
          aria-label={ariaLabel}
          aria-owns={ownedIds.join(' ')}
          className="sr-only"
        />
      ) : null}
      {options.map((option, index) => {
        const isActive = option.value === value;
        const Icon = option.icon;
        const tone = option.tone != null ? tintClasses(option.tone) : null;
        const activeStyle: CSSProperties | undefined =
          isActive && option.accent != null
            ? { color: option.accent, borderColor: option.accent }
            : undefined;
        const mark =
          option.glyph != null ? (
            <span className="flex shrink-0 items-center">{option.glyph}</span>
          ) : Icon != null ? (
            <Icon
              size={GLYPH[step]}
              aria-hidden
              className={cn(
                'shrink-0',
                isActive && option.accent == null && tone != null && tone.icon,
              )}
            />
          ) : null;

        if (option.node !== undefined) {
          return (
            <Fragment key={option.value}>
              {option.node({
                isActive,
                handleKey: option.handleKey,
                select: () => onChange(option.value),
              })}
            </Fragment>
          );
        }

        const close = option.onClose;
        const isIconOnly = option.isIconOnly === true && mark !== null;
        const tab = (
          <OptionalTooltip
            key={option.value}
            content={option.tooltip ?? option.hint ?? (isIconOnly ? option.label : undefined)}
            anchorClassName={fill ? 'w-full' : undefined}
          >
            <button
              type="button"
              role="tab"
              id={isOwnedList ? tabIdOf({ value: option.value }) : undefined}
              data-dock-tab={option.handleKey}
              aria-label={option.ariaLabel ?? (isIconOnly ? option.label : undefined)}
              aria-selected={isActive}
              tabIndex={index === focusIndex ? 0 : -1}
              disabled={option.disabled}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => moveTabFocus({ event, index, options, tablistRef, onChange })}
              style={activeStyle}
              className={cn(
                segmentTabClassName({ isActive: isActive && slide === null, step }),
                isActive && slide !== null && 'text-foreground hover:bg-transparent',
                fill && 'w-full',
                FOCUS_RING,
                option.disabled === true &&
                  cn(DISABLED, 'hover:bg-transparent hover:text-disabled-foreground'),
                close !== undefined && 'pr-6',
              )}
            >
              {mark}
              {isIconOnly ? null : (
                <span className="min-w-0">
                  <span data-tab-label="" className="block truncate">
                    {option.label}
                  </span>
                </span>
              )}
              {tabBadgeOf({ badge: option.badge })}
            </button>
          </OptionalTooltip>
        );
        if (close === undefined) {
          return tab;
        }
        return (
          <div key={option.value} className="relative flex min-w-0 items-center">
            {tab}
            <IconButton
              icon={X}
              label={`Close ${option.label}`}
              size="xs"
              iconSize={ICON_SIZE.mark}
              onClick={close}
              className="absolute right-0.5 top-1/2 size-4 -translate-y-1/2"
            />
          </div>
        );
      })}
    </div>
  );
};
