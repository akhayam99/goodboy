import { useEffect, useState, type FocusEvent } from 'react';
import { cn, ToastItemMotion, useListMotion } from '@goodboy/ui';
import { ToastCard } from './ToastCard';
import { ToastOverflowChip } from './ToastOverflowChip';
import { TOAST_GUTTER_PX, type ToastPlacement } from './toastPlacementOf';
import { toastRowsOf } from './toastRowsOf';
import type { ToastItem } from './types';

type DismissParams = {
  readonly id: string;
};

type OverflowParams = {
  readonly suppressedIds: ReadonlyArray<string>;
};

type DropParams = {
  readonly ids: ReadonlyArray<string>;
};

type BlurParams = {
  readonly event: FocusEvent<HTMLDivElement>;
};

type ToastStackProps = {
  readonly toasts: ReadonlyArray<ToastItem>;
  readonly bottom: number | null;
  readonly placement: ToastPlacement;
  readonly onDismiss: (params: DismissParams) => void;
  readonly onOpenOverflow: (params: OverflowParams) => void;
  readonly onDrop: (params: DropParams) => void;
};

type StyleParams = Pick<ToastStackProps, 'bottom' | 'placement'>;

const styleOf = ({ bottom, placement }: StyleParams) => {
  if (placement.kind === 'top') {
    return { top: 8, bottom: 'auto' };
  }
  const lifted = bottom === null ? {} : { bottom };
  if (placement.kind === 'left') {
    return {
      ...lifted,
      right: placement.right,
      maxWidth: `calc(100vw - ${placement.right + TOAST_GUTTER_PX}px)`,
    };
  }
  return lifted;
};

export const ToastStack = ({
  toasts,
  bottom,
  placement,
  onDismiss,
  onOpenOverflow,
  onDrop,
}: ToastStackProps) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const isHeld = isHovered || isFocused;
  const isTop = placement.kind === 'top';
  const rows = toastRowsOf({
    toasts,
    isExpanded: isHeld,
    maxTop: placement.kind === 'top' ? placement.maxCards : null,
  });
  const droppedKey = rows.droppedIds.join('|');

  useEffect(() => {
    if (droppedKey !== '') {
      onDrop({ ids: droppedKey.split('|') });
    }
  }, [droppedKey, onDrop]);

  const entries = useListMotion({
    items: rows.visible.map((toast) => ({ key: toast.id, value: toast })),
    resetKey: 'toasts',
  });

  const onBlur = ({ event }: BlurParams) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) {
      return;
    }
    setIsFocused(false);
  };

  if (entries.length === 0 && rows.overflowIds.length === 0) {
    return null;
  }

  return (
    <div
      data-toast-stack=""
      {...(placement.kind === 'cover' ? { 'data-toast-cover': '' } : {})}
      style={styleOf({ bottom, placement })}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={(event) => onBlur({ event })}
      className={cn(
        'pointer-events-none fixed right-4 z-toast flex w-[22.5rem] max-w-[calc(100vw-2rem)] flex-col gap-tight',
        isTop ? 'top-2' : 'bottom-4',
      )}
    >
      {rows.overflowIds.length > 0 && (
        <ToastOverflowChip
          count={rows.overflowIds.length}
          onOpen={() => onOpenOverflow({ suppressedIds: rows.overflowIds })}
        />
      )}
      {entries.map((entry) => (
        <ToastItemMotion key={entry.key} phase={entry.phase}>
          <ToastCard
            toast={entry.value}
            isCompact={rows.isCompact && entry.value.isCalendar}
            isHeld={isHeld}
            onDismiss={onDismiss}
          />
        </ToastItemMotion>
      ))}
    </div>
  );
};
