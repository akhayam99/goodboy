import { useEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
import { Calendar, CircleAlert, CircleCheck, Info, TriangleAlert, X } from '@goodboy/ui/icons';
import {
  Button,
  cn,
  FLOATING_SURFACE,
  ICON_SIZE,
  IconButton,
  ScrollFade,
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

type BlurParams = {
  readonly event: FocusEvent<HTMLDivElement>;
};

type BodyClickParams = {
  readonly event: MouseEvent<HTMLDivElement>;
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

const LINE_FITS = 80;

const isAssertive = ({ kind }: { kind: ToastKind }): boolean => kind === 'error';

export const ToastCard = ({
  toast,
  isCompact = false,
  isHeld = false,
  onDismiss,
}: ToastCardProps) => {
  const duration = toastDuration({
    persist: toast.persist,
    hasAction: toast.action != null,
    ...(toast.durationMs !== undefined && { durationMs: toast.durationMs }),
  });
  const remainingRef = useRef<number | null>(duration);
  const [hasFocus, setHasFocus] = useState(false);
  const [isWhole, setIsWhole] = useState(false);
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

  const { onOpen } = toast;
  const onBodyClick = ({ event }: BodyClickParams) => {
    if (onOpen === undefined || !(event.target instanceof Element)) {
      return;
    }
    if (event.target.closest('button') === null) {
      onOpen();
    }
  };

  const hasTitle = toast.title !== undefined && toast.title !== '';
  const headline = hasTitle ? toast.title : toast.message;
  const line = joinFacts({ facts: [hasTitle ? toast.message : null, toast.context] });
  const hasLine = line !== '' && !isCompact;
  const { action, secondaryAction } = toast;
  const isLineCut =
    hasLine &&
    (toast.canShowWhole === true || toast.kind === 'error') &&
    !isWhole &&
    (line.length > LINE_FITS || line.includes('\n'));
  const hasActions = action !== undefined || secondaryAction !== undefined || isLineCut;
  const dismiss = () => onDismiss({ id: toast.id });
  const isLive = toast.announce === undefined;

  const Mark = toast.isCalendar ? Calendar : KIND_ICON[toast.kind];
  const tint = tintClasses(KIND_TONE[toast.kind]);
  const actions = hasActions ? (
    <div className="flex shrink-0 grow items-center justify-end gap-tight">
      {isLineCut ? (
        <Button size="xs" variant="quiet" onClick={() => setIsWhole(true)}>
          Show all
        </Button>
      ) : null}
      {secondaryAction === undefined ? null : (
        <ToastActionButton action={secondaryAction} onDone={dismiss} />
      )}
      {action === undefined ? null : <ToastActionButton action={action} onDone={dismiss} />}
    </div>
  ) : null;

  return (
    <div
      role={isLive ? (isAssertive({ kind: toast.kind }) ? 'alert' : 'status') : undefined}
      aria-live={isLive ? (isAssertive({ kind: toast.kind }) ? 'assertive' : 'polite') : undefined}
      data-toast-id={toast.id}
      data-toast-calendar={toast.isCalendar ? '' : undefined}
      onClick={(event) => onBodyClick({ event })}
      onFocus={() => setHasFocus(true)}
      onBlur={(event) => onBlur({ event })}
      className={cn(
        'pointer-events-auto relative w-full',
        onOpen !== undefined && 'cursor-pointer',
      )}
    >
      {isLive ? null : (
        <span role="status" aria-live="polite" className="sr-only">
          {toast.announce}
        </span>
      )}
      <div
        data-toast-card=""
        data-tone={KIND_TONE[toast.kind]}
        className={cn(
          FLOATING_SURFACE,
          'grid min-w-0 grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-tight gap-y-tight p-default',
        )}
      >
        <Mark size={ICON_SIZE.mark} aria-hidden className={cn('shrink-0', tint.icon)} />
        <div className="flex min-w-0 items-baseline gap-tight">
          <TruncatedText
            as="p"
            lines={1}
            data-toast-title=""
            className="min-w-0 flex-1 text-ui text-strong text-foreground"
          >
            {headline}
          </TruncatedText>
          {isCompact && toast.message !== '' ? (
            <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
              {toast.message}
            </span>
          ) : null}
          {toast.count > 1 && (
            <span className="shrink-0 text-chip tabular-nums text-muted-foreground">
              ×{toast.count}
            </span>
          )}
        </div>
        <IconButton
          icon={X}
          label="Dismiss notification"
          variant="ghost"
          iconSize={ICON_SIZE.row}
          onClick={dismiss}
        />
        {hasLine || actions !== null ? (
          <div className="col-span-2 col-start-2 flex min-w-0 flex-wrap items-center gap-x-tight gap-y-tight">
            {hasLine && isWhole ? (
              <ScrollFade
                className="max-h-64 min-w-0 basis-full"
                isPageScroller={false}
                fadeSize="h-6"
              >
                <p
                  data-toast-whole=""
                  className="text-meta whitespace-pre-wrap wrap-anywhere text-muted-foreground select-text"
                >
                  {line}
                </p>
              </ScrollFade>
            ) : null}
            {hasLine && !isWhole && (
              <TruncatedText
                as="p"
                lines={2}
                className="min-w-0 shrink grow-[100] basis-40 text-meta text-muted-foreground"
              >
                {line}
              </TruncatedText>
            )}
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
};
