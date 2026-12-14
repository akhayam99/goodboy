import { useId, useRef } from 'react';
import { cn } from '../../cn';
import { Button } from '../Button';
import { DISABLED } from '../../disabledStyle';
import { FOCUS_RING } from '../../focusRing';
import { OptionalTooltip } from '../OptionalTooltip';
import { ScrollFade } from '../ScrollFade';
import type { SegmentedTabOption } from '../SegmentedTabs';
import { moveTabFocus } from '../tabListKeys';
import { tabBadgeOf } from '../tabBadgeOf';
import { useTabFill } from './useTabFill';

export type PageTabOption<T extends string = string> = Pick<
  SegmentedTabOption<T>,
  'value' | 'label' | 'badge' | 'tooltip' | 'disabled'
>;

type Props<T extends string = string> = {
  readonly options: ReadonlyArray<PageTabOption<T>>;
  readonly value: T | null;
  readonly onChange: (value: T) => void;
  readonly ariaLabel: string;
};

type SignatureParams = {
  readonly option: PageTabOption;
};

const tabSignatureOf = ({ option }: SignatureParams): string => {
  const badge =
    typeof option.badge === 'string' || typeof option.badge === 'number' ? option.badge : '';
  return `${option.value}|${option.label}|${badge}`;
};

export const PageTabs = <T extends string>({ options, value, onChange, ariaLabel }: Props<T>) => {
  const tablistRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const { fill, isAnimated, truncatedValues } = useTabFill({
    tablistRef,
    viewportRef,
    selectedValue: value,
    signature: options.map((option) => tabSignatureOf({ option })).join('\n'),
  });
  const focusIndex =
    value === null
      ? Math.max(
          0,
          options.findIndex((option) => option.disabled !== true),
        )
      : options.findIndex((option) => option.value === value);

  return (
    <ScrollFade
      orientation="horizontal"
      scrollbar="none"
      viewportRef={viewportRef}
      isPageScroller={false}
      className="h-9 min-w-0"
    >
      <div
        ref={tablistRef}
        role="tablist"
        aria-label={ariaLabel}
        data-slot="page-tabs"
        className="relative flex h-9 w-max min-w-full items-center gap-1"
      >
        {fill === null ? null : (
          <span
            aria-hidden
            data-slot="page-tabs-fill"
            data-animated={isAnimated}
            style={{ translate: `${fill.left}px 0`, width: fill.width }}
            className="material-raised pointer-events-none absolute left-0 top-1 h-7 rounded-sm bg-selected in-data-[material=glass]:rounded-full data-[animated=true]:transition-[translate,width] data-[animated=true]:duration-settle data-[animated=true]:ease-settle"
          />
        )}
        {options.map((option, index) => {
          const isActive = option.value === value;
          const isCut = truncatedValues.includes(option.value);
          return (
            <OptionalTooltip
              key={option.value}
              content={option.tooltip ?? (isCut ? option.label : undefined)}
            >
              <Button
                variant="quiet"
                size="sm"
                role="tab"
                id={`${baseId}-${option.value}`}
                data-tab-value={option.value}
                aria-selected={isActive}
                tabIndex={index === focusIndex ? 0 : -1}
                disabled={option.disabled}
                onClick={() => onChange(option.value)}
                onKeyDown={(event) => moveTabFocus({ event, index, options, tablistRef, onChange })}
                className={cn(
                  'relative flex max-w-[200px] shrink-0 items-center gap-2 rounded-sm px-3 in-data-[material=glass]:rounded-full text-ui motion-safe:transition-colors',
                  isActive
                    ? 'text-foreground [&_[data-muted-count]]:text-muted-foreground'
                    : 'text-muted-foreground hover:bg-hover hover:text-foreground',
                  FOCUS_RING,
                  option.disabled === true &&
                    cn(DISABLED, 'hover:bg-transparent hover:text-disabled-foreground'),
                )}
              >
                <span data-tab-label="" className="min-w-0 truncate">
                  {option.label}
                </span>
                {tabBadgeOf({ badge: option.badge })}
              </Button>
            </OptionalTooltip>
          );
        })}
      </div>
    </ScrollFade>
  );
};
