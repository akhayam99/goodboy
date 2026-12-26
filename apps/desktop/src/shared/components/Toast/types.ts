import type { ButtonIntent, ButtonVariant } from '@goodboy/ui';

export type ToastKind = 'info' | 'warning' | 'error' | 'success';

export type ToastAction = {
  readonly label: string;
  readonly hint?: string;
  readonly onClick: () => void;
  readonly undo?: () => Promise<boolean>;
  readonly isKeptOpen?: boolean;
  readonly variant?: Extract<ButtonVariant, 'primary' | 'secondary' | 'ghost' | 'quiet'>;
  readonly intent?: ButtonIntent;
};

export type ToastItem = {
  readonly dedupeKey?: string;
  readonly notificationIds?: ReadonlyArray<string>;
  readonly id: string;
  readonly kind: ToastKind;
  readonly message: string;
  readonly title?: string;
  readonly context?: string;
  readonly persist: boolean;
  readonly durationMs?: number;
  readonly action?: ToastAction;
  readonly secondaryAction?: ToastAction;
  readonly isCalendar: boolean;
  readonly announce?: string;
  readonly canShowWhole?: boolean;
  readonly onOpen?: () => void;
  readonly calendarAt?: number;
  readonly onDismiss?: () => void;
  readonly count: number;
  readonly revision: number;
};
