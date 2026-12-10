import type { ToastItem } from './types';

type Params = {
  readonly a: ToastItem;
  readonly b: Omit<ToastItem, 'id' | 'count' | 'revision'>;
};

export const isSameToast = ({ a, b }: Params): boolean => {
  if (a.isCalendar || a.kind !== b.kind) {
    return false;
  }
  if (
    a.notificationIds !== undefined &&
    b.notificationIds !== undefined &&
    a.dedupeKey !== undefined
  ) {
    return a.dedupeKey === b.dedupeKey;
  }
  return a.dedupeKey === b.dedupeKey && a.title === b.title && a.message === b.message;
};
