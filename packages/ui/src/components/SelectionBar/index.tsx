import { OptionalTooltip } from '../OptionalTooltip';
import { Tooltip } from '../Tooltip';
import { useEffect, useRef, type ReactNode } from 'react';
import { X } from '../../icons';
import { cn } from '../../cn';
import { FLOATING_SURFACE } from '../../floatingSurface';
import { FOCUS_RING } from '../../focusRing';
import { tintClasses } from '../../tint';
import { useEscapeLayer } from '../../useEscapeLayer';
import { Button } from '../Button';
import { KeyHint } from '../KeyHint';
import { IconButton } from '../IconButton';

export type SelectionVerb = {
  readonly id: string;
  readonly label: string;
  readonly ariaLabel?: string;
  readonly title?: string;
  readonly icon?: ReactNode;
  readonly tone?: 'neutral' | 'danger' | 'primary';
  readonly hint?: string;
  readonly isBusy?: boolean;
  readonly isDisabled?: boolean;
  readonly onRun: () => void;
};

export type SelectionBarPlacement = 'overlay' | 'sticky' | 'flow';

export type SelectionBarProps = {
  readonly count: number;
  readonly total: number;
  readonly verbs: ReadonlyArray<SelectionVerb>;
  readonly onClear: () => void;
  readonly onSelectAll: () => void;
  readonly confirm?: ReactNode;
  readonly onDismissConfirm?: () => void;
  readonly note?: ReactNode;
  readonly hint?: string;
  readonly clearShortcut?: string;
  readonly selectAllShortcut?: string;
  readonly onFocusReturn?: () => void;
  readonly onHeightChange?: (height: number) => void;
  readonly placement?: SelectionBarPlacement;
  readonly ariaLabel?: string;
  readonly className?: string;
};

const PLACEMENT_CLASSES: Record<SelectionBarPlacement, string> = {
  overlay:
    'pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center gap-2 px-3 *:pointer-events-auto',
  sticky:
    'pointer-events-none sticky bottom-4 z-20 flex flex-col items-center gap-2 px-3 *:pointer-events-auto',
  flow: 'flex flex-col items-center gap-2',
};

export const SelectionBar = ({
  count,
  total,
  verbs,
  onClear,
  onSelectAll,
  confirm = null,
  onDismissConfirm,
  note = null,
  hint,
  clearShortcut,
  selectAllShortcut,
  onFocusReturn,
  onHeightChange,
  placement = 'overlay',
  ariaLabel,
  className,
}: SelectionBarProps) => {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<Element | null>(null);
  const wasConfirmingRef = useRef(false);
  const wasShownRef = useRef(false);
  const returnRef = useRef(onFocusReturn);
  returnRef.current = onFocusReturn;
  const heightRef = useRef(onHeightChange);
  heightRef.current = onHeightChange;
  const isConfirming = confirm !== null;
  const hasBar = count > 0;
  const isShown = hasBar || isConfirming || note !== null;

  useEscapeLayer(() => {
    if (isConfirming) {
      onDismissConfirm?.();
      return;
    }
    onClear();
  }, hasBar || isConfirming);

  useEffect(() => {
    const dock = dockRef.current;
    const wasConfirming = wasConfirmingRef.current;
    wasConfirmingRef.current = isConfirming;
    if (isConfirming && !wasConfirming) {
      const active = document.activeElement;
      triggerRef.current =
        dock !== null && active !== null && dock.contains(active) ? active : null;
      dock?.querySelector<HTMLElement>('[data-confirm-cancel]')?.focus();
      return;
    }
    if (isConfirming || !wasConfirming) {
      return;
    }
    const trigger = triggerRef.current;
    triggerRef.current = null;
    const active = document.activeElement;
    const isLost = active === null || active === document.body || !document.contains(active);
    if (!isLost) {
      return;
    }
    if (trigger instanceof HTMLElement && trigger.isConnected) {
      trigger.focus();
      return;
    }
    returnRef.current?.();
  }, [isConfirming]);

  useEffect(() => {
    if (wasShownRef.current && !isShown) {
      const active = document.activeElement;
      if (active === null || active === document.body || !document.contains(active)) {
        returnRef.current?.();
      }
    }
    wasShownRef.current = isShown;
  }, [isShown]);

  useEffect(() => {
    const dock = dockRef.current;
    if (!isShown || dock === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry !== undefined) {
        heightRef.current?.(entry.contentRect.height);
      }
    });
    observer.observe(dock);
    return () => {
      observer.disconnect();
      heightRef.current?.(0);
    };
  }, [isShown]);

  if (!isShown) {
    return null;
  }

  return (
    <div
      ref={dockRef}
      data-selection-dock
      data-placement={placement}
      aria-live="polite"
      className={cn(PLACEMENT_CLASSES[placement], className)}
    >
      {confirm}
      {note}
      {hasBar ? (
        <div
          role="toolbar"
          aria-label={ariaLabel ?? `${count} selected`}
          className={cn(
            FLOATING_SURFACE,
            'flex max-w-full flex-wrap items-center gap-x-4 gap-y-2 py-1 pl-1 pr-2 motion-safe:animate-studio-in in-data-[material=glass]:rounded-full',
          )}
        >
          <span className="flex items-center gap-2">
            <IconButton
              icon={X}
              size="xs"
              label="Clear selection"
              shortcut={clearShortcut}
              onClick={onClear}
            />
            <span className="whitespace-nowrap text-ui tabular-nums text-foreground">
              {count} selected
            </span>
            {count < total ? (
              <Tooltip content="Select all" shortcut={selectAllShortcut}>
                <button
                  type="button"
                  onClick={onSelectAll}
                  className={cn(
                    'whitespace-nowrap rounded-md px-2 py-1 text-meta text-muted-foreground hover:bg-hover hover:text-foreground motion-safe:transition-colors in-data-[material=glass]:rounded-full',
                    FOCUS_RING,
                  )}
                >
                  Select all {total}
                </button>
              </Tooltip>
            ) : null}
          </span>
          {verbs.length === 0 ? null : (
            <span className="flex flex-wrap items-center gap-1">
              {verbs.map((verb) => (
                <OptionalTooltip key={verb.id} content={verb.title}>
                  <Button
                    variant={verb.tone === 'primary' ? 'primary' : 'ghost'}
                    size="sm"
                    aria-label={verb.ariaLabel ?? verb.label}
                    isBusy={verb.isBusy}
                    disabled={verb.isDisabled}
                    onClick={verb.onRun}
                    className={cn(
                      'gap-2 whitespace-nowrap',
                      verb.tone === 'danger' &&
                        cn(tintClasses('danger').text, tintClasses('danger').hoverBg),
                    )}
                  >
                    {verb.icon}
                    {verb.label}
                    {verb.hint === undefined ? null : <KeyHint keys={verb.hint} isOnTone />}
                  </Button>
                </OptionalTooltip>
              ))}
            </span>
          )}
        </div>
      ) : null}
      {hasBar && hint !== undefined ? (
        <p
          data-selection-hint=""
          className="max-w-full text-balance text-center text-meta text-faint-foreground"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
};
