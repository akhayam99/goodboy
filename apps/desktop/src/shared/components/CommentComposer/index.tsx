import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { Button, cn, useEscapeLayer } from '@goodboy/ui';
import { PromptField } from '../PromptField';
import { useFocusReturn } from '../../hooks/useFocusReturn';

export type CommentComposerBody = {
  readonly body: string;
};

type ComposerNow = {
  readonly label: string;
  readonly onSend: (params: CommentComposerBody) => void | Promise<void>;
};

type Props = {
  readonly label: string;
  readonly submitLabel: string;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly onSubmit: (params: CommentComposerBody) => void | Promise<void>;
  readonly onCancel: () => void;
  readonly onEscape?: () => void;
  readonly now?: ComposerNow;
  readonly hasPreview?: boolean;
  readonly hint?: string;
  readonly onKeep?: (params: CommentComposerBody) => void | Promise<void>;
  readonly lead?: ReactNode;
  readonly placeholder?: string;
  readonly cancelLabel?: string;
  readonly isEmptyAllowed?: boolean;
  readonly isBusy?: boolean;
  readonly error?: string | null;
  readonly testId?: string;
  readonly className?: string;
};

type SendParams = Readonly<{
  send: (params: CommentComposerBody) => void | Promise<void>;
}>;

const ESCAPE_HINT = 'Esc cancels';

const KEEP_HINT = 'Esc keeps it as a draft';

export const CommentComposer = ({
  label,
  submitLabel,
  value,
  onChange,
  onSubmit,
  onCancel,
  onEscape,
  now,
  hasPreview = true,
  hint,
  onKeep,
  lead,
  placeholder,
  cancelLabel = 'Cancel',
  isEmptyAllowed = false,
  isBusy = false,
  error = null,
  testId,
  className,
}: Props) => {
  const [isPending, setIsPending] = useState(false);
  const [isSendingNow, setIsSendingNow] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isPressingInside = useRef(false);
  const body = value.trim();
  const isBlocked = body === '' && !isEmptyAllowed;
  const isWorking = isBusy || isPending;
  const isKeeping = onKeep !== undefined && body !== '';

  const run = ({ send }: SendParams) => {
    const result = send({ body });
    if (!(result instanceof Promise)) {
      return;
    }
    setIsPending(true);
    void result.finally(() => setIsPending(false));
  };

  const submit = (): void => {
    if (isBlocked || isWorking) {
      return;
    }
    setIsSendingNow(false);
    run({ send: onSubmit });
  };

  const sendNow = (): void => {
    if (now === undefined || body === '' || isWorking) {
      return;
    }
    setIsSendingNow(true);
    run({ send: now.onSend });
  };

  const keep = (): void => {
    if (onKeep === undefined || isWorking) {
      return;
    }
    run({ send: onKeep });
  };

  useEffect(() => {
    const release = (): void => {
      isPressingInside.current = false;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, []);

  useEscapeLayer(onEscape ?? (isKeeping ? keep : onCancel));
  useFocusReturn({ rootRef });

  const leave = ({ relatedTarget: next }: FocusEvent<HTMLDivElement>): void => {
    if (
      !isKeeping ||
      isPressingInside.current ||
      (next instanceof Node && rootRef.current?.contains(next) === true)
    ) {
      return;
    }
    keep();
  };

  return (
    <div
      ref={rootRef}
      data-slot="comment-composer"
      data-testid={testId}
      className={cn('flex min-w-0 flex-col gap-2', className)}
      onBlur={leave}
      onPointerDownCapture={() => {
        isPressingInside.current = true;
      }}
      onPointerUpCapture={() => {
        isPressingInside.current = false;
      }}
    >
      {lead}
      <PromptField
        kind="document"
        autoFocus
        hasPreview={hasPreview}
        variant={hasPreview ? 'card' : 'bare'}
        label={label}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onSubmit={submit}
        keyLabels={{ send: submitLabel.toLowerCase() }}
        isSubmitBlocked={isBlocked}
        minRows={hasPreview ? 2 : 1}
        maxRows={12}
      />
      {error === null ? null : (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="min-w-0 flex-1 text-meta text-faint-foreground">
          {hint ?? (onKeep === undefined ? ESCAPE_HINT : KEEP_HINT)}
        </span>
        <Button variant="ghost" size="sm" disabled={isWorking} onClick={onCancel}>
          {cancelLabel}
        </Button>
        {now === undefined ? null : (
          <Button
            variant="secondary"
            size="sm"
            data-comment-now=""
            disabled={isBlocked}
            isBusy={isWorking && isSendingNow}
            onClick={sendNow}
          >
            {now.label}
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          disabled={isBlocked}
          isBusy={isWorking && !isSendingNow}
          onClick={submit}
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  );
};
