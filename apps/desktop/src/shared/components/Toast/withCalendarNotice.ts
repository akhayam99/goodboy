import type { ShowCalendarNoticeParams } from './toastContext';
import type { ToastItem } from './types';

type Params = {
  readonly toasts: ReadonlyArray<ToastItem>;
  readonly notice: ShowCalendarNoticeParams;
};

export const withCalendarNotice = ({ toasts, notice }: Params): ReadonlyArray<ToastItem> => {
  const {
    key,
    at,
    title,
    message,
    context,
    action,
    secondaryAction,
    announce,
    canShowWhole = false,
    onOpen,
    onDismiss,
  } = notice;
  const held = toasts.find((toast) => toast.isCalendar && toast.dedupeKey === key);
  const fresh = {
    dedupeKey: key,
    kind: 'info' as const,
    isCalendar: true,
    calendarAt: at,
    persist: true,
    title,
    message,
    context,
    action,
    secondaryAction,
    announce,
    canShowWhole,
    onOpen,
    onDismiss,
  };
  if (held === undefined) {
    return [...toasts, { ...fresh, id: crypto.randomUUID(), count: 1, revision: 0 }];
  }
  if (
    held.title === title &&
    held.message === message &&
    held.context === context &&
    held.calendarAt === at &&
    held.announce === announce &&
    held.action?.label === action?.label &&
    held.secondaryAction?.label === secondaryAction?.label
  ) {
    return toasts;
  }
  return toasts.map((toast) =>
    toast.id === held.id ? { ...toast, ...fresh, revision: toast.revision + 1 } : toast,
  );
};
