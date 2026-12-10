import type { ToastItem } from './types';

type Params = {
  readonly toasts: ReadonlyArray<ToastItem>;
  readonly ids: ReadonlySet<string>;
};

export const toastsWithoutIds = ({ toasts, ids }: Params): ReadonlyArray<ToastItem> =>
  toasts.flatMap((toast) => {
    const held = toast.notificationIds;
    if (held === undefined) {
      return [toast];
    }
    const remaining = held.filter((id) => !ids.has(id));
    if (remaining.length === held.length) {
      return [toast];
    }
    if (remaining.length === 0) {
      return [];
    }
    return [
      { ...toast, notificationIds: remaining, count: Math.min(toast.count, remaining.length) },
    ];
  });
