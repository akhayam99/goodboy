import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../cn';
import { FLOATING_SURFACE } from '../../floatingSurface';
import { placeFloating, type FloatingCoords } from '../../placeFloating';
import { hasSubmenu } from './hasSubmenu';
import { MenuRow } from './MenuRow';
import { menuShapeOf } from './menuShapeOf';
import { focusFirstMenuItem, isMenuNavigationKey, moveMenuFocus } from './menuKeys';
import type { MenuItemEntry } from './menuTypes';

const PANEL_WIDTH = 200;
const EDGE = 8;
const GAP = 4;

type RowParams = {
  readonly entry: MenuItemEntry;
};

type ChooseParams = RowParams & {
  readonly anchor: HTMLElement;
};

type Props = {
  readonly label: string;
  readonly items: ReadonlyArray<MenuItemEntry>;
  readonly anchor: HTMLElement;
  readonly expandedKey: string | null;
  readonly onChoose: (params: ChooseParams) => void;
  readonly onBack: () => void;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLDivElement>;
};

export const MenuSubmenuPanel = ({
  label,
  items,
  anchor,
  expandedKey,
  onChoose,
  onBack,
}: Props) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const [position, setPosition] = useState<FloatingCoords | null>(null);
  const { hasIcons } = menuShapeOf({ entries: items });

  const choose = ({ entry }: RowParams) => {
    if (entry.blockedReason != null || entry.isDisabled === true || entry.isBusy === true) {
      return;
    }
    const row = rowRefs.current.get(entry.key);
    if (row === undefined) {
      return;
    }
    onChoose({ entry, anchor: row });
  };

  useLayoutEffect(() => {
    setPosition(
      placeFloating({
        anchor: anchor.getBoundingClientRect(),
        tip: { width: PANEL_WIDTH, height: panelRef.current?.offsetHeight ?? 0 },
        side: 'right',
        gap: GAP,
        edge: EDGE,
        alignment: 'start',
        crossInset: GAP,
      }),
    );
  }, [anchor]);

  useLayoutEffect(() => {
    if (position === null || panelRef.current === null) {
      return;
    }
    focusFirstMenuItem({ container: panelRef.current });
  }, [position]);

  const handleKey = ({ event }: KeyParams) => {
    const container = panelRef.current;
    if (container === null) {
      return;
    }
    if (isMenuNavigationKey(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      moveMenuFocus({ container, key: event.key });
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      onBack();
    }
  };

  return createPortal(
    <div
      ref={panelRef}
      role="menu"
      aria-label={label}
      data-menu-panel
      data-menu-portal
      onKeyDown={(event) => handleKey({ event })}
      style={{
        left: position?.left ?? 0,
        top: position?.top ?? 0,
        width: PANEL_WIDTH,
        visibility: position === null ? 'hidden' : 'visible',
      }}
      className={cn(
        FLOATING_SURFACE,
        'fixed z-popover flex max-h-80 flex-col p-1 text-meta motion-safe:animate-popover-in',
      )}
    >
      {items.map((item) => (
        <MenuRow
          key={item.key}
          entry={item}
          hasIcon={hasIcons}
          isExpanded={expandedKey === item.key}
          rowRef={(node) => {
            if (node === null) {
              rowRefs.current.delete(item.key);
              return;
            }
            rowRefs.current.set(item.key, node);
          }}
          onActivate={() => choose({ entry: item })}
          onHover={() => undefined}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight' && hasSubmenu({ entry: item })) {
              event.preventDefault();
              event.stopPropagation();
              choose({ entry: item });
            }
          }}
        />
      ))}
    </div>,
    document.body,
  );
};
