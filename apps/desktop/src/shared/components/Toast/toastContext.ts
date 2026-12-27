import { createContext } from 'react';
import type { ToastAction, ToastKind } from './types';

type ShowToastKind = Exclude<ToastKind, 'error'>;

export type ShowToastParams = {
  readonly dedupeKey?: string;
  readonly kind: ShowToastKind;
  readonly message: string;
  readonly title?: string;
  readonly context?: string;
  readonly persist?: boolean;
  readonly durationMs?: number;
  readonly action?: ToastAction;
  readonly onDismiss?: () => void;
};

export type ShowToast = (params: ShowToastParams) => void;

export type PreviewNotificationParams = {
  readonly dedupeKey?: string;
  readonly notificationIds?: ReadonlyArray<string>;
  readonly severity: ToastKind;
  readonly title: string;
  readonly message: string;
  readonly context?: string;
  readonly action?: ToastAction;
  readonly persist: boolean;
  readonly onDismiss?: () => void;
};

export type ShowCalendarNoticeParams = {
  readonly key: string;
  readonly at: number;
  readonly title: string;
  readonly message: string;
  readonly context?: string;
  readonly action?: ToastAction;
  readonly secondaryAction?: ToastAction;
  readonly announce: string;
  readonly canShowWhole?: boolean;
  readonly onOpen?: () => void;
  readonly onDismiss: () => void;
};

export type RemoveCalendarNoticeParams = {
  readonly key: string;
};

export type RemoveNotificationIdsParams = {
  readonly ids: ReadonlySet<string>;
};

export type RemoveToastParams = {
  readonly dedupeKey: string;
};

export type ToastContextValue = {
  showToast: ShowToast;
  removeToast: (params: RemoveToastParams) => void;
  previewNotification: (params: PreviewNotificationParams) => void;
  removeNotificationIds: (params: RemoveNotificationIdsParams) => void;
  showCalendarNotice: (params: ShowCalendarNoticeParams) => void;
  removeCalendarNotice: (params: RemoveCalendarNoticeParams) => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);
