import { useEffect, useRef, useState, type ClipboardEvent, type ReactNode } from 'react';
import { ICON_SIZE, IconButton, cn, useEscapeLayer } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import type { ConnectStep } from '../connectStep';
import { ConnectFrameStep } from './ConnectFrameStep';
import { NO_DICTATION } from '../../../shared/dictation/NO_DICTATION';

type Props = {
  readonly label: string;
  readonly glyph: ReactNode;
  readonly why?: string | null;
  readonly steps: readonly [ConnectStep, ConnectStep, ConnectStep];
  readonly headAction?: ReactNode;
  readonly hasHead?: boolean;
  readonly isFlat?: boolean;
  readonly shouldTakeFocus?: boolean;
  readonly onPasteText?: (text: string) => void;
  readonly onClose?: (() => void) | null;
};

type PasteParams = {
  readonly event: ClipboardEvent<HTMLElement>;
};

const PLAIN_FIELD = 'input:not([data-connect-secret]), textarea, [contenteditable="true"]';

export const ConnectFrame = ({
  label,
  glyph,
  why = null,
  steps,
  headAction,
  hasHead = true,
  isFlat = false,
  shouldTakeFocus = false,
  onPasteText,
  onClose = null,
}: Props) => {
  const opener = useRef<Element | null>(null);
  const frame = useRef<HTMLElement>(null);
  const [canTakeFocus] = useState(shouldTakeFocus);

  useEffect(() => {
    opener.current = document.activeElement;
    if (canTakeFocus) {
      frame.current?.focus();
    }
  }, [canTakeFocus]);

  const close = (): void => {
    onClose?.();
    window.requestAnimationFrame(() => {
      const target = opener.current;
      if (target instanceof HTMLElement && target.isConnected) {
        target.focus();
      }
    });
  };

  useEscapeLayer(close, onClose !== null);

  const paste = ({ event }: PasteParams): void => {
    const target = event.target;
    if (onPasteText === undefined) {
      return;
    }
    if (target instanceof Element && target.closest(PLAIN_FIELD) !== null) {
      return;
    }
    const text = event.clipboardData.getData('text').trim();
    if (text === '') {
      return;
    }
    event.preventDefault();
    onPasteText(text);
  };

  return (
    <section
      ref={frame}
      aria-label={`Connect ${label}`}
      tabIndex={-1}
      {...NO_DICTATION}
      onPaste={(event) => paste({ event })}
      className={cn(
        'flex min-w-0 flex-col gap-1 rounded-frame text-left focus-visible:outline-none',
        !isFlat && 'bg-subtle p-default',
      )}
    >
      {hasHead ? (
        <div className="flex min-h-7 min-w-0 items-center gap-tight">
          <span aria-hidden className="inline-flex shrink-0">
            {glyph}
          </span>
          <span className="shrink-0 text-heading text-foreground">{label}</span>
          <span className="min-w-0 flex-1 truncate text-meta text-faint-foreground">
            {why ?? ''}
          </span>
          {headAction ?? null}
          {onClose === null ? null : (
            <IconButton
              icon={X}
              iconSize={ICON_SIZE.row}
              label={`Close ${label}`}
              onClick={close}
            />
          )}
        </div>
      ) : null}
      <ol aria-live="polite" className="flex min-w-0 flex-col">
        {steps.map((step, index) => (
          <ConnectFrameStep key={step.id} step={step} ordinal={index + 1} />
        ))}
      </ol>
    </section>
  );
};
