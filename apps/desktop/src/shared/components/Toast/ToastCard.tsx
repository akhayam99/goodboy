import { useEffect, useRef, useState, type FocusEvent } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from '@goodboy/ui/icons';
import {
  cn,
  FLOATING_SURFACE,
  ICON_SIZE,
  IconButton,
  tintClasses,
  TruncatedText,
  useEscapeLayer,
  type NoticeTone,
} from '@goodboy/ui';

import { joinFacts } from '../../utils/joinFacts';
import { useIsWindowFocused } from '../../hooks/useIsWindowFocused';
import { ToastActionButton } from './ToastActionButton';
import { toastDuration } from './toastTiming';
import type { ToastItem, ToastKind } from './types';

type ToastCardProps = {
  readonly toast: ToastItem;
  readonly isCompact?: boolean;
  readonly isHeld?: boolean;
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

type BlurParams = {
  readonly event: FocusEvent<HTMLDivElement>;
};

const isAssertive = ({ kind }: { kind: ToastKind }): boolean => kind === 'error';

export const ToastCard = ({
  toast,
  isCompact = false,
  isHeld = false,
  onDismiss,
}: ToastCardProps) => {
  const duration = toastDuration({ persist: toast.persist, hasAction: toast.action != null });
  const remainingRef = useRef<number | null>(duration);
  const [hasFocus, setHasFocus] = useState(false);
  const isWindowFocused = useIsWindowFocused();
  const isPaused = isHeld || !isWindowFocused;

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

  const onBlur = ({ event }: BlurParams) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) {
      return;
    }
    setHasFocus(false);
  };

  useEscapeLayer(() => onDismiss({ id: toast.id }), hasFocus);

  const hasTitle = toast.title !== undefined && toast.title !== '';
  const headline = hasTitle ? toast.title : toast.message;
  const line = joinFacts({ facts: [hasTitle ? toast.message : null, toast.context] });
  const hasLine = line !== '';
  const { action, secondaryAction } = toast;
  const hasActions = action !== undefined || secondaryAction !== undefined;
  const dismiss = () => onDismiss({ id: toast.id });

  const Mark = KIND_ICON[toast.kind];
  const tint = tintClasses(KIND_TONE[toast.kind]);
  const actions = hasActions ? (
    <div className="flex shrink-0 items-center justify-end gap-tight">
      {secondaryAction === undefined ? null : (
        <ToastActionButton action={secondaryAction} onDone={dismiss} />
      )}
      {action === undefined ? null : <ToastActionButton action={action} onDone={dismiss} />}
    </div>
  ) : null;

  return (
    <div
      role={isAssertive({ kind: toast.kind }) ? 'alert' : 'status'}
      aria-live={isAssertive({ kind: toast.kind }) ? 'assertive' : 'polite'}
      data-toast-id={toast.id}
      data-toast-calendar={toast.isCalendar ? '' : undefined}
      onFocus={() => setHasFocus(true)}
      onBlur={(event) => onBlur({ event })}
      className="pointer-events-auto relative w-full"
    >
      <div
        data-toast-card=""
        data-tone={KIND_TONE[toast.kind]}
        className={cn(FLOATING_SURFACE, 'flex min-w-0 flex-col gap-tight p-default')}
      >
        <div className="flex min-w-0 items-center gap-tight">
          <Mark size={ICON_SIZE.mark} aria-hidden className={cn('shrink-0', tint.icon)} />
          <p className="min-w-0 flex-1 text-ui text-strong text-foreground">
            <TruncatedText lines={1}>{headline}</TruncatedText>
          </p>
          {toast.count > 1 && (
            <span className="shrink-0 text-chip tabular-nums text-muted-foreground">
              ×{toast.count}
            </span>
          )}
          <IconButton
            icon={X}
            label="Dismiss notification"
            variant="ghost"
            iconSize={ICON_SIZE.row}
            onClick={dismiss}
          />
        </div>
        {isCompact ? (
          <div className="flex min-w-0 items-center gap-tight">
            {hasLine && (
              <TruncatedText
                as="p"
                lines={1}
                className="min-w-0 flex-1 text-meta text-muted-foreground"
              >
                {line}
              </TruncatedText>
            )}
            {actions}
          </div>
        ) : (
          <>
            {hasLine && (
              <TruncatedText as="p" lines={1} className="text-meta text-muted-foreground">
                {line}
              </TruncatedText>
            )}
            {actions}
          </>
        )}
      </div>
    </div>
  );
};
