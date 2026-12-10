import type { ToastItem } from './types';

export const MAX_NORMAL_TOASTS = 3;

const COMPACT_FROM = 2;

type Params = {
  readonly toasts: ReadonlyArray<ToastItem>;
  readonly isExpanded: boolean;
  readonly maxTop: number | null;
};

export type ToastRows = {
  readonly visible: ReadonlyArray<ToastItem>;
  readonly overflowIds: ReadonlyArray<string>;
  readonly droppedIds: ReadonlyArray<string>;
  readonly isCompact: boolean;
};

export const toastRowsOf = ({ toasts, isExpanded, maxTop }: Params): ToastRows => {
  const normal = toasts.filter((toast) => !toast.isCalendar);
  const calendar = toasts
    .filter((toast) => toast.isCalendar)
    .sort((a, b) => (b.calendarAt ?? 0) - (a.calendarAt ?? 0));
  const hiddenCount = isExpanded ? 0 : Math.max(0, normal.length - MAX_NORMAL_TOASTS);
  const older = normal.slice(0, hiddenCount);
  const shown = normal.slice(hiddenCount);
  const overflowIds = older.filter((toast) => toast.persist).map((toast) => toast.id);
  const droppedIds = older.filter((toast) => !toast.persist).map((toast) => toast.id);
  const ordered = [...shown, ...calendar];
  const visible = maxTop === null ? ordered : ordered.slice(-maxTop);
  return {
    visible,
    overflowIds: maxTop === null ? overflowIds : [],
    droppedIds,
    isCompact: calendar.length >= COMPACT_FROM,
  };
};
