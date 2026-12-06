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
import { MutedCount } from './MutedCount';
import { moveTabFocus } from './tabListKeys';
import { segmentTabClassName } from '../segmentTabClassName';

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
  readonly variant?: 'pill' | 'card' | 'underline';
  readonly ariaLabel: string;
  readonly className?: string;
  readonly fill?: boolean;
};

export const SEGMENTED_FRAME_CLASSES = {
  xs: 'h-7',
  sm: 'h-8',
} as const satisfies Record<'xs' | 'sm', string>;

type BadgeParams = {
  readonly badge: ReactNode;
};

const tabBadgeOf = ({ badge }: BadgeParams): ReactNode => {
  if (badge === null || badge === undefined || badge === false || badge === '' || badge === '0') {
    return null;
  }
  if (typeof badge === 'number') {
    return <MutedCount count={badge} />;
  }
  if (typeof badge === 'string') {
    return (
      <span data-muted-count="" className="shrink-0 tabular-nums text-faint-foreground">
        {badge}
      </span>
    );
  }
  return badge;
};

const UNDERLINE_FRAME =
  'relative flex h-9 min-w-0 items-stretch gap-4 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border-soft';

type UnderlineParams = {
  readonly isActive: boolean;
};

const underlineTabClasses = ({ isActive }: UnderlineParams): string =>
  cn(
    'relative flex shrink-0 items-center gap-2 text-ui motion-safe:transition-colors',
    isActive
      ? 'z-10 text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary'
      : 'text-muted-foreground hover:text-foreground',
  );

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

  const isUnderline = variant === 'underline';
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
      data-slot={isUnderline ? 'page-tabs' : undefined}
      className={cn(
        isUnderline
          ? UNDERLINE_FRAME
          : cn(
              'gap-0.5 rounded-md bg-fill p-0.5',
              SEGMENTED_FRAME_CLASSES[step],
              fill ? 'grid w-full' : 'inline-flex w-fit items-center',
            ),
        className,
      )}
      style={gridStyle}
    >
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
        const tab = (
          <OptionalTooltip
            key={option.value}
            content={option.tooltip ?? option.hint}
            anchorClassName={isUnderline ? 'flex' : fill ? 'w-full' : undefined}
          >
            <button
              type="button"
              role="tab"
              id={isOwnedList ? tabIdOf({ value: option.value }) : undefined}
              data-dock-tab={option.handleKey}
              aria-label={option.ariaLabel}
              aria-selected={isActive}
              tabIndex={index === focusIndex ? 0 : -1}
              disabled={option.disabled}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => moveTabFocus({ event, index, options, tablistRef, onChange })}
              style={activeStyle}
              className={cn(
                isUnderline
                  ? underlineTabClasses({ isActive })
                  : cn(segmentTabClassName({ isActive, step }), fill && 'w-full'),
                FOCUS_RING,
                option.disabled === true &&
                  cn(DISABLED, 'hover:bg-transparent hover:text-disabled-foreground'),
                close !== undefined && 'pr-6',
              )}
            >
              {mark}
              <span className="min-w-0">
                <span data-tab-label="" className="block truncate">
                  {option.label}
                </span>
              </span>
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
