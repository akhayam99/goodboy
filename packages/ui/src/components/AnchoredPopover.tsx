import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../cn';
import { DURATION_QUICK_MS } from '../motionTimings';
import type { DropdownController } from '../useDropdown';
import { DropdownBackdrop } from '../useDropdown/DropdownBackdrop';
import { usePresence } from '../usePresence';
import { Popover } from './Popover';
import { useMenuKeys } from './ContextMenu/useMenuKeys';

export type AnchoredPopoverProps = {
  readonly dropdown: DropdownController;
  readonly trigger: ReactNode;
  readonly children: ReactNode;
  readonly role?: 'menu' | 'dialog' | 'listbox';
  readonly ariaLabel?: string;
  readonly className?: string;
  readonly bodyClassName?: string;
  readonly viewportRef?: RefObject<HTMLDivElement | null>;
  readonly anchorClassName?: string;
  readonly hasBackdrop?: boolean;
  readonly tabIndex?: number;
};

export const AnchoredPopover = ({
  dropdown,
  trigger,
  children,
  role,
  ariaLabel,
  className,
  bodyClassName,
  viewportRef,
  anchorClassName,
  hasBackdrop = false,
  tabIndex,
}: AnchoredPopoverProps) => {
  const onMenuKeyDown = useMenuKeys({
    containerRef: dropdown.popupRef,
    isOpen: dropdown.open,
    isEnabled: role === 'menu',
  });
  const { isMounted, isLeaving } = usePresence({
    isOpen: dropdown.open,
    elementRef: dropdown.popupRef,
    exitMs: DURATION_QUICK_MS,
  });
  return (
    <div ref={dropdown.containerRef} className={cn('relative', anchorClassName)}>
      {trigger}
      {isMounted && children != null
        ? createPortal(
            <div data-dropdown-portal>
              {hasBackdrop && !isLeaving ? <DropdownBackdrop onClose={dropdown.close} /> : null}
              <Popover
                innerRef={dropdown.popupRef}
                role={role}
                ariaLabel={ariaLabel}
                tabIndex={tabIndex}
                isLeaving={isLeaving}
                onKeyDown={onMenuKeyDown}
                onMouseDown={dropdown.markPress}
                style={dropdown.popupStyle}
                className={cn(dropdown.popupClassName, className)}
                bodyClassName={bodyClassName}
                viewportRef={viewportRef}
              >
                {children}
              </Popover>
            </div>,
            dropdown.portalTarget,
          )
        : null}
    </div>
  );
};
