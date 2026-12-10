import { cn } from '@goodboy/ui';
import { ToastCard } from './ToastCard';
import { ToastOverflowChip } from './ToastOverflowChip';
import { TOAST_GUTTER_PX, type ToastPlacement } from './toastPlacementOf';
import type { ToastItem } from './types';

const MAX_PERSISTED_TOASTS = 3;

type ToastStackProps = {
  readonly toasts: ReadonlyArray<ToastItem>;
  readonly bottom: number | null;
  readonly placement: ToastPlacement;
  readonly onDismiss: (params: { id: string }) => void;
  readonly onOpenOverflow: (params: { suppressedIds: ReadonlyArray<string> }) => void;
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
}: ToastStackProps) => {
  if (toasts.length === 0) {
    return null;
  }
  const isTop = placement.kind === 'top';
  const persisted = toasts.filter((toast) => toast.persist);
  const overflowCount = isTop ? 0 : Math.max(0, persisted.length - MAX_PERSISTED_TOASTS);
  const suppressedIds = persisted.slice(0, overflowCount).map((toast) => toast.id);
  const suppressed = new Set(suppressedIds);
  const unsuppressed = toasts.filter((toast) => !suppressed.has(toast.id));
  const visible = placement.kind === 'top' ? unsuppressed.slice(-placement.maxCards) : unsuppressed;

  return (
    <div
      data-toast-stack=""
      {...(placement.kind === 'cover' ? { 'data-toast-cover': '' } : {})}
      style={styleOf({ bottom, placement })}
      className={cn(
        'pointer-events-none fixed right-4 z-toast flex w-[22.5rem] max-w-[calc(100vw-2rem)] flex-col gap-2',
        isTop ? 'top-2' : 'bottom-4',
      )}
    >
      {overflowCount > 0 && (
        <ToastOverflowChip count={overflowCount} onOpen={() => onOpenOverflow({ suppressedIds })} />
      )}
      {visible.map((toast) => (
        <ToastCard
          key={toast.id}
          toast={toast}
          isCondensed={placement.kind === 'top' && placement.isCondensed}
          onDismiss={onDismiss}
        />
      ))}
    </div>
  );
};
