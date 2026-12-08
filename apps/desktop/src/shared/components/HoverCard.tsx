import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  FLOATING_SURFACE,
  POPOVER_WIDTH_PX,
  cn,
  useCloseOnOutsidePointer,
  useEscapeLayer,
  useFloatingPlace,
  useHoverSurface,
} from '@goodboy/ui';

const GAP = 8;
const EDGE = 8;

type Props = {
  readonly anchor: HTMLElement | null;
  readonly contentKey: string;
  readonly testId: string;
  readonly onKeep: () => void;
  readonly onLeave: () => void;
  readonly onClose: () => void;
  readonly children: ReactNode;
};

export const HoverCard = ({
  anchor,
  contentKey,
  testId,
  onKeep,
  onLeave,
  onClose,
  children,
}: Props) => {
  const isShown = anchor !== null && anchor.isConnected;
  const cardRef = useRef<HTMLDivElement | null>(null);
  useEscapeLayer(onClose, isShown);
  useHoverSurface({ isActive: isShown });
  useCloseOnOutsidePointer({ isActive: isShown, anchorRef: cardRef, close: onClose });
  const place = useFloatingPlace({
    anchor,
    tipRef: cardRef,
    isActive: isShown,
    side: 'bottom',
    alignment: 'start',
    gap: GAP,
    edge: EDGE,
    contentKey,
  });

  if (!isShown) {
    return null;
  }

  return createPortal(
    <div
      ref={cardRef}
      role="tooltip"
      data-testid={testId}
      data-hover-surface=""
      onMouseEnter={onKeep}
      onMouseLeave={onLeave}
      style={{
        position: 'fixed',
        width: POPOVER_WIDTH_PX.standard,
        top: place === null ? 0 : place.top,
        left: place === null ? 0 : place.left,
        visibility: place === null ? 'hidden' : 'visible',
      }}
      className={cn(
        FLOATING_SURFACE,
        'z-popover flex flex-col gap-default p-default text-meta',
        place !== null && 'motion-safe:animate-popover-in',
      )}
    >
      {children}
    </div>,
    document.body,
  );
};
