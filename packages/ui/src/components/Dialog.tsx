import {
  useId,
  useEffect,
  useRef,
  type KeyboardEventHandler,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { cn } from '../cn';
import { useEscapeLayer } from '../useEscapeLayer';
import { Divider } from './Divider';
import { ScrollFade } from './ScrollFade';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';

export type DialogSurface = 'floating' | 'screen';

const SURFACE: Record<DialogSurface, string> = {
  floating: 'bg-floating',
  screen: 'bg-background',
};

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  size?: DialogSize;
  surface?: DialogSurface;
  className?: string;
  showClose?: boolean;
  closeOnBackdrop?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  returnFocusTo?: () => HTMLElement | null;
  fullScreenOnSmall?: boolean;
  fixedHeightClass?: string;
  bodyClassName?: string;
  headerBordered?: boolean;
  panel?: ReactNode;
  panelWidthClass?: string;
  panelClassName?: string;
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
};

const SIZE: Record<DialogSize, string> = {
  sm: 'w-[24rem]',
  md: 'w-[32rem]',
  lg: 'w-[44rem]',
  xl: 'w-[56rem]',
  '2xl': 'w-[64rem]',
  full: 'w-screen',
};

const MIN_HEIGHT: Record<DialogSize, string> = {
  sm: 'min-h-[16rem]',
  md: 'min-h-[24rem]',
  lg: 'min-h-[28rem]',
  xl: 'min-h-[32rem]',
  '2xl': 'min-h-[34rem]',
  full: 'min-h-screen',
};

const SMALL_VIEWPORT = 'max-md:w-screen max-md:h-screen max-md:max-h-screen max-md:max-w-none';

const FIRST_FOCUSABLE =
  'input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export const Dialog = ({
  open,
  onClose,
  title,
  description,
  children,
  size = 'md',
  surface = 'floating',
  className,
  showClose = true,
  closeOnBackdrop = true,
  initialFocusRef,
  returnFocusTo,
  fullScreenOnSmall = false,
  fixedHeightClass,
  bodyClassName,
  headerBordered = true,
  panel,
  panelWidthClass = 'w-48',
  panelClassName,
  onKeyDown,
}: DialogProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const uid = useId();
  const titleId = title ? `${uid}-title` : undefined;
  const descId = description ? `${uid}-desc` : undefined;

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const programmaticCloseRef = useRef(false);
  const openerRef = useRef<HTMLElement | null>(null);

  const returnFocusToRef = useRef(returnFocusTo);
  useEffect(() => {
    returnFocusToRef.current = returnFocusTo;
  });

  const returnFocus = () => {
    const stable = returnFocusToRef.current?.() ?? null;
    const opener = stable?.isConnected === true ? stable : openerRef.current;
    openerRef.current = null;
    if (opener?.isConnected === true) {
      opener.focus();
    }
  };

  useEscapeLayer(() => onCloseRef.current(), open);

  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }

    const handleClose = () => {
      if (programmaticCloseRef.current) {
        programmaticCloseRef.current = false;
        return;
      }
      onCloseRef.current();
      returnFocus();
    };
    dialog.addEventListener('close', handleClose);

    if (open && !dialog.open) {
      const opener = document.activeElement;
      openerRef.current = opener instanceof HTMLElement ? opener : null;
      dialog.showModal();
      const target =
        initialFocusRef?.current ??
        (bodyRef.current ?? dialog).querySelector<HTMLElement>(FIRST_FOCUSABLE);
      target?.focus();
    }
    if (!open && dialog.open) {
      programmaticCloseRef.current = true;
      dialog.close();
      returnFocus();
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) {
        programmaticCloseRef.current = true;
        dialog.close();
        returnFocus();
      }
    };
  }, [open, initialFocusRef]);

  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (!closeOnBackdrop) {
      return;
    }
    if (event.target === ref.current) {
      onClose();
    }
  };

  return (
    <dialog
      ref={ref}
      onClick={onBackdropClick}
      onCancel={onCancel}
      onKeyDown={onKeyDown}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className={cn(
        'overflow-hidden rounded-lg border border-floating-edge p-0 text-foreground shadow-lg',
        SURFACE[surface],
        size === 'full' && 'max-h-none max-w-none rounded-none border-0 shadow-none',
        fullScreenOnSmall &&
          'max-md:m-0 max-md:h-screen max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:rounded-none max-md:border-0 max-md:shadow-none',
      )}
    >
      <div
        className={cn(
          'flex min-h-0 flex-col',
          fixedHeightClass ?? (size === 'full' ? 'h-screen' : 'max-h-[85vh]'),
          fixedHeightClass ? null : MIN_HEIGHT[size],
          SIZE[size],
          fullScreenOnSmall && SMALL_VIEWPORT,
          className,
        )}
      >
        {title || description || showClose ? (
          <>
            <header className="flex shrink-0 items-start justify-between gap-default px-inset py-default">
              <div className="flex min-w-0 flex-col gap-1">
                {title ? (
                  <h2 id={titleId} className="text-heading tracking-tight text-foreground">
                    {title}
                  </h2>
                ) : null}
                {description ? (
                  <p id={descId} className="text-meta text-muted-foreground">
                    {description}
                  </p>
                ) : null}
              </div>
              {showClose ? (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground motion-safe:transition-colors hover:bg-hover hover:text-foreground"
                >
                  <span aria-hidden className="text-title leading-none">
                    ×
                  </span>
                </button>
              ) : null}
            </header>
            {headerBordered ? <Divider /> : null}
          </>
        ) : null}
        {panel ? (
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <div
              className={cn(
                'flex shrink-0 flex-col gap-0.5 px-3 py-inset',
                panelWidthClass,
                panelClassName,
              )}
            >
              {panel}
            </div>
            <Divider orientation="vertical" />
            <div ref={bodyRef} className="min-w-0 flex-1">
              <ScrollFade
                className="min-w-0 flex-1 text-body"
                viewportClassName={cn(
                  'flex flex-col',
                  bodyClassName ?? 'gap-default px-inset py-inset',
                )}
              >
                {children}
              </ScrollFade>
            </div>
          </div>
        ) : (
          <div ref={bodyRef} className="min-h-0 flex-1">
            <ScrollFade
              className="min-h-0 flex-1 text-body"
              viewportClassName={cn(
                'flex flex-col',
                bodyClassName ?? 'gap-default px-inset py-inset',
              )}
            >
              {children}
            </ScrollFade>
          </div>
        )}
      </div>
    </dialog>
  );
};
