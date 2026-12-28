import { useState, type ReactNode } from 'react';
import { cn } from '../cn';
import { formatError } from '../formatError';
import { tintClasses, type Tone } from '../tint';
import { Button, type ButtonIntent, type ButtonVariant } from './Button';

export type ConfirmRole = 'primary' | 'alert' | 'caution' | 'danger';

export type ConfirmAltAction = {
  readonly label: string;
  readonly onClick: () => void;
  readonly icon?: ReactNode;
  readonly disabled?: boolean;
};

type Props = {
  readonly role: ConfirmRole;
  readonly icon: ReactNode;
  readonly title: string;
  readonly description?: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly altAction?: ConfirmAltAction;
  readonly note?: ReactNode;
  readonly children?: ReactNode;
  readonly onConfirm: () => void | Promise<void>;
  readonly onCancel: () => void;
  readonly isBusy?: boolean;
  readonly isConfirmDisabled?: boolean;
  readonly isCancelLeading?: boolean;
  readonly className?: string;
};

const ROLE_TONE: Record<ConfirmRole, Tone> = {
  primary: 'primary',
  alert: 'warning',
  caution: 'warning',
  danger: 'danger',
};

const ROLE_VARIANT: Record<ConfirmRole, ButtonVariant> = {
  primary: 'primary',
  alert: 'primary',
  caution: 'primary',
  danger: 'danger',
};

const ROLE_INTENT: Record<ConfirmRole, ButtonIntent> = {
  primary: 'primary',
  alert: 'primary',
  caution: 'caution',
  danger: 'destructive',
};

export const InlineConfirm = ({
  role,
  icon,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  altAction,
  note,
  children,
  onConfirm,
  onCancel,
  isBusy = false,
  isConfirmDisabled = false,
  isCancelLeading = false,
  className,
}: Props) => {
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tint = tintClasses(ROLE_TONE[role]);
  const busy = isBusy || isRunning;

  const confirm = async () => {
    setIsRunning(true);
    setError(null);
    try {
      await onConfirm();
    } catch (caught) {
      setError(formatError(caught));
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div
      role="group"
      aria-label={title}
      data-surface="plain"
      className={cn('flex min-w-0 flex-col gap-tight p-default text-meta', className)}
    >
      <div className="flex min-w-0 items-start gap-2">
        <span className={cn('flex h-4 shrink-0 items-center', tint.icon)} aria-hidden>
          {icon}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="font-semibold text-foreground">{title}</p>
          {description != null && description !== '' && (
            <p className="text-muted-foreground">{description}</p>
          )}
        </div>
      </div>

      {children}
      {note}
      {error !== null && error !== '' && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}

      <div
        className={cn(
          'flex min-w-0 flex-wrap items-center gap-2',
          altAction != null ? 'justify-between' : 'justify-end',
        )}
      >
        {altAction != null && (
          <Button
            variant="ghost"
            size="sm"
            onClick={altAction.onClick}
            disabled={busy || altAction.disabled === true}
          >
            {altAction.icon}
            {altAction.label}
          </Button>
        )}
        <div className="flex items-center gap-2">
          <Button
            variant={isCancelLeading ? 'primary' : 'secondary'}
            size="sm"
            data-confirm-cancel
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={isCancelLeading ? 'quiet' : ROLE_VARIANT[role]}
            intent={isCancelLeading ? 'neutral' : ROLE_INTENT[role]}
            size="sm"
            data-confirm-action
            onClick={() => void confirm()}
            isBusy={busy}
            disabled={isConfirmDisabled}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
