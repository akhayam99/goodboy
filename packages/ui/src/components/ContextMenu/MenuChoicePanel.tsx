import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check } from '../../icons';
import { cn } from '../../cn';
import { FLOATING_SURFACE } from '../../floatingSurface';
import { ScrollFade } from '../ScrollFade';
import { focusFirstMenuItem, isMenuNavigationKey, moveMenuFocus } from './menuKeys';
import type { MenuChoice } from './menuTypes';
import { ICON_SIZE } from '../../iconSize';

const PANEL_WIDTH = 240;
const DESCRIBED_PANEL_WIDTH = 304;
const EDGE = 8;
const GAP = 4;

type Props = {
  readonly label: string;
  readonly choices: ReadonlyArray<MenuChoice>;
  readonly anchor: HTMLElement;
  readonly onChoose: (choice: string) => void;
  readonly onBack: () => void;
  readonly onClose: () => void;
};

type Position = {
  readonly left: number;
  readonly top: number;
};

export const MenuChoicePanel = ({ label, choices, anchor, onChoose, onBack, onClose }: Props) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const [position, setPosition] = useState<Position | null>(null);
  const isDescribed = choices.some(
    (choice) => (choice.description ?? '') !== '' || (choice.hint ?? '') !== '',
  );
  const width = isDescribed ? DESCRIBED_PANEL_WIDTH : PANEL_WIDTH;

  useLayoutEffect(() => {
    const rect = anchor.getBoundingClientRect();
    const height = panelRef.current?.offsetHeight ?? 0;
    const fitsRight = rect.right + GAP + width <= window.innerWidth - EDGE;
    const left = fitsRight ? rect.right + GAP : Math.max(EDGE, rect.left - GAP - width);
    const top = Math.max(EDGE, Math.min(rect.top - GAP, window.innerHeight - EDGE - height));
    setPosition({ left, top });
  }, [anchor, width]);

  useLayoutEffect(() => {
    if (position === null || panelRef.current === null) {
      return;
    }
    const current = panelRef.current.querySelector<HTMLElement>('[aria-checked="true"]');
    if (current === null) {
      focusFirstMenuItem({ container: panelRef.current });
      return;
    }
    current.focus();
  }, [position]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const container = panelRef.current;
    if (container === null) {
      return;
    }
    if (isMenuNavigationKey(event.key)) {
      event.preventDefault();
      moveMenuFocus({ container, key: event.key });
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onBack();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      onClose();
    }
  };

  return createPortal(
    <div
      ref={panelRef}
      role="menu"
      aria-label={label}
      data-menu-panel
      data-menu-portal
      onKeyDown={onKeyDown}
      style={{
        left: position?.left ?? 0,
        top: position?.top ?? 0,
        width,
        visibility: position === null ? 'hidden' : 'visible',
      }}
      className={cn(
        FLOATING_SURFACE,
        'fixed z-popover flex max-h-96 flex-col text-meta motion-safe:animate-popover-in',
      )}
    >
      <ScrollFade
        className="flex min-h-0 flex-1 flex-col"
        viewportClassName="flex h-auto min-h-0 flex-1 flex-col p-1"
        fadeSize={12}
        fadeFrom="floating"
      >
        {choices.map((choice) => {
          const describedId = `${baseId}-${choice.id}`;
          const hasDetail = (choice.description ?? '') !== '' || (choice.hint ?? '') !== '';
          return (
            <button
              key={choice.id}
              type="button"
              role="menuitemradio"
              aria-checked={choice.isCurrent}
              aria-label={choice.label}
              aria-describedby={hasDetail ? describedId : undefined}
              tabIndex={-1}
              data-menu-label={choice.label}
              onClick={() => onChoose(choice.id)}
              className={cn(
                'flex w-full items-start gap-2 rounded-sm px-2 py-2 text-left text-foreground hover:bg-hover focus:bg-hover focus-visible:outline-none',
                choice.isCurrent && 'text-ui',
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="min-w-0 truncate">{choice.label}</span>
                {hasDetail ? (
                  <span id={describedId} className="flex min-w-0 flex-col gap-0.5">
                    {(choice.description ?? '') === '' ? null : (
                      <span className="line-clamp-2 text-muted-foreground">
                        {choice.description}
                      </span>
                    )}
                    {(choice.hint ?? '') === '' ? null : (
                      <span className="truncate text-faint-foreground">{choice.hint}</span>
                    )}
                  </span>
                ) : null}
              </span>
              {choice.isCurrent ? (
                <Check
                  size={ICON_SIZE.row}
                  aria-hidden
                  className="shrink-0 text-muted-foreground"
                />
              ) : null}
            </button>
          );
        })}
      </ScrollFade>
    </div>,
    document.body,
  );
};
