import { useEffect, useRef, useState, type FocusEvent } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from '@goodboy/ui/icons';
import {
  Button,
  cn,
  FLOATING_SURFACE,
  ICON_SIZE,
  IconButton,
  KeyHint,
  tintClasses,
  TruncatedText,
  type NoticeTone,
} from '@goodboy/ui';

import { useIsWindowFocused } from '../../hooks/useIsWindowFocused';
import { toastDuration } from './toastTiming';
import type { ToastItem, ToastKind } from './types';

type ToastCardProps = {
  readonly toast: ToastItem;
  readonly isCondensed?: boolean;
  readonly onDismiss: (params: { id: string }) => void;
};

const KIND_TONE = {
  error: 'danger',
  warning: 'warning',
  success: 'success',
  info: 'info',
} as const satisfies Record<ToastKind, NoticeTone>;

const KIND_ICON = {
  error: CircleAlert,
  warning: TriangleAlert,
  success: CircleCheck,
  info: Info,
} as const satisfies Record<ToastKind, unknown>;

const isAssertive = ({ kind }: { kind: ToastKind }): boolean =>
  kind === 'error' || kind === 'warning';

export const ToastCard = ({ toast, isCondensed = false, onDismiss }: ToastCardProps) => {
  const [isShown, setIsShown] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const duration = toastDuration({ persist: toast.persist, hasAction: toast.action != null });
  const remainingRef = useRef<number | null>(duration);
  const isWindowFocused = useIsWindowFocused();
  const isPaused = isHovered || isFocused || !isWindowFocused;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setIsShown(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    remainingRef.current = duration;
  }, [duration, toast.revision]);

  useEffect(() => {
    if (duration === null || isPaused) {
      return;
    }
    const startedAt = Date.now();
    const timer = setTimeout(() => onDismiss({ id: toast.id }), remainingRef.current ?? duration);
    return () => {
      clearTimeout(timer);
      const left = (remainingRef.current ?? duration) - (Date.now() - startedAt);
      remainingRef.current = Math.max(0, left);
    };
  }, [duration, isPaused, toast.id, toast.revision, onDismiss]);

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) {
      return;
    }
    setIsFocused(false);
  };

  const hasTitle = toast.title !== undefined && toast.title !== '';
  const hasContext = toast.context !== undefined && toast.context !== '';
  const { action } = toast;
  const headline = hasTitle ? toast.title : toast.message;
  const hasMessageInBody = hasTitle && toast.message !== '';

  const Mark = KIND_ICON[toast.kind];
  const tint = tintClasses(KIND_TONE[toast.kind]);

  return (
    <div
      role={isAssertive({ kind: toast.kind }) ? 'alert' : 'status'}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={onBlur}
      className={cn(
        'pointer-events-auto relative w-full',
        'motion-safe:transition-all motion-safe:duration-200',
        isShown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
      )}
    >
      <div
        data-toast-card=""
        data-tone={KIND_TONE[toast.kind]}
        className={cn(FLOATING_SURFACE, 'flex min-w-0 flex-col gap-1 p-default')}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-tight">
          <Mark size={ICON_SIZE.mark} aria-hidden className={cn('shrink-0', tint.icon)} />
          <p className="min-w-0 flex-1 basis-32 text-ui text-strong text-foreground">
            <TruncatedText lines={hasTitle ? 1 : 2}>{headline}</TruncatedText>
            {toast.count > 1 && (
              <span className="ml-2 text-chip tabular-nums text-muted-foreground">
                ×{toast.count}
              </span>
            )}
          </p>
          {action === undefined ? null : (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                action.onClick();
                if (action.isKeptOpen !== true) {
                  onDismiss({ id: toast.id });
                }
              }}
            >
              {action.label}
              {action.hint !== undefined && <KeyHint keys={action.hint} />}
            </Button>
          )}
          <IconButton
            icon={X}
            label="Dismiss notification"
            variant="ghost"
            iconSize={ICON_SIZE.row}
            onClick={() => onDismiss({ id: toast.id })}
          />
        </div>
        {hasMessageInBody && (
          <TruncatedText
            as="p"
            lines={isCondensed ? 1 : 2}
            className="break-words text-meta text-muted-foreground"
          >
            {toast.message}
          </TruncatedText>
        )}
        {hasContext && !isCondensed && (
          <p className="truncate text-meta text-faint-foreground">{toast.context}</p>
        )}
      </div>
    </div>
  );
};
