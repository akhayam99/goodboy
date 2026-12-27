import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { cn } from '../cn';
import { usePopoverPortalTarget } from '../PopoverPortalContext';
import { useEscapeLayer } from '../useEscapeLayer';
import { useDropdownDirection } from '../useDropdownDirection';
import type { DropdownAlign, DropdownSide } from '../useDropdownDirection';

const FOCUSABLE_TRIGGER =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const OPEN_TRIGGER = 'button[aria-expanded="true"]:not([disabled])';

type OpenChange = {
  readonly isOpen: boolean;
};

type OpenControl = {
  readonly isOpen: boolean;
  readonly onChange: (params: OpenChange) => void;
};

type Params = {
  readonly control?: OpenControl;
  readonly disabled?: boolean;
  readonly side?: DropdownSide;
  readonly align?: DropdownAlign;
  readonly width?: string;
  readonly expectedHeight?: number;
  readonly expectedWidth?: number;
  readonly openEvent?: string;
  readonly isEscapeEnabled?: boolean;
  readonly isAtLeastTriggerWidth?: boolean;
  readonly viewportMargin?: number;
  readonly maxWidth?: number;
};

export type DropdownController = {
  readonly open: boolean;
  readonly close: () => void;
  readonly toggle: () => void;
  readonly containerRef: RefObject<HTMLDivElement | null>;
  readonly popupRef: RefObject<HTMLDivElement | null>;
  readonly popupStyle: CSSProperties | undefined;
  readonly popupClassName: string;
  readonly portalTarget: Element;
  readonly markPress: () => void;
};

export const useDropdown = ({
  control,
  disabled = false,
  side = 'bottom',
  align = 'start',
  width,
  expectedHeight = 200,
  expectedWidth = 160,
  openEvent,
  isEscapeEnabled = true,
  isAtLeastTriggerWidth = false,
  viewportMargin,
  maxWidth,
}: Params): DropdownController => {
  const [isOwnOpen, setIsOwnOpen] = useState(false);
  const open = control?.isOpen ?? isOwnOpen;
  const openRef = useRef(open);
  openRef.current = open;
  const controlRef = useRef(control);
  controlRef.current = control;
  const setOpen = useCallback((next: boolean) => {
    if (controlRef.current === undefined) {
      openRef.current = next;
      setIsOwnOpen(next);
      return;
    }
    if (openRef.current !== next) {
      controlRef.current.onChange({ isOpen: next });
    }
  }, []);
  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const isPressInsideRef = useRef(false);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const markPress = useCallback(() => {
    isPressInsideRef.current = true;
  }, []);
  const popupStyle = useDropdownDirection({
    triggerRef: containerRef,
    popupRef,
    open,
    expectedHeight,
    expectedWidth,
    side,
    align,
    shouldMatchTriggerWidth: width == null,
    isAtLeastTriggerWidth,
    isAnchorWrapper: true,
    viewportMargin,
    maxWidth,
  });

  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      const wasPressInside = isPressInsideRef.current;
      isPressInsideRef.current = false;
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (
        wasPressInside ||
        containerRef.current?.contains(target) === true ||
        popupRef.current?.contains(target) === true ||
        (target instanceof Element &&
          target.closest('[data-menu-portal], [data-toast-stack]') !== null)
      ) {
        return;
      }
      close();
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [close]);

  const closeFromEscape = useCallback(() => {
    const focused = document.activeElement;
    const isFocusLost = focused == null || focused === document.body;
    const isFocusInside = popupRef.current?.contains(focused) === true;
    setOpen(false);
    if (!isFocusLost && !isFocusInside) {
      return;
    }
    const container = containerRef.current;
    const trigger =
      container?.querySelector<HTMLElement>(OPEN_TRIGGER) ??
      container?.querySelector<HTMLElement>(FOCUSABLE_TRIGGER);
    trigger?.focus();
  }, [setOpen]);

  useEscapeLayer(closeFromEscape, open && isEscapeEnabled);

  useEffect(() => {
    if (openEvent == null) {
      return;
    }
    const onOpenRequest = () => {
      if (!disabled) {
        setOpen(true);
      }
    };
    window.addEventListener(openEvent, onOpenRequest);
    return () => window.removeEventListener(openEvent, onOpenRequest);
  }, [openEvent, disabled, setOpen]);

  const toggle = useCallback(() => {
    if (disabled) {
      return;
    }
    setOpen(!openRef.current);
  }, [disabled, setOpen]);
  const layerTarget = usePopoverPortalTarget();
  const portalTarget =
    layerTarget ?? containerRef.current?.closest('dialog[open]') ?? document.body;

  return {
    open,
    close,
    toggle,
    containerRef,
    popupRef,
    popupStyle,
    popupClassName: cn('fixed z-popover', width),
    portalTarget,
    markPress,
  };
};
