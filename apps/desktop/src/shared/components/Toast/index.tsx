import { useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { isSameToast } from './isSameToast';
import { mergedDismissOf } from './mergedDismissOf';
import { mergedIdsOf } from './mergedIdsOf';
import { toastsWithoutIds } from './toastsWithoutIds';
import { ToastStack } from './ToastStack';
import { ToastLiftContext, type SetLiftParams } from './toastLiftContext';
import { withCalendarNotice } from './withCalendarNotice';
import { useToastPlacement } from './useToastPlacement';
import {
  ToastContext,
  type PreviewNotificationParams,
  type RemoveCalendarNoticeParams,
  type RemoveNotificationIdsParams,
  type RemoveToastParams,
  type ShowCalendarNoticeParams,
  type ShowToastParams,
  type ToastContextValue,
} from './toastContext';
import type { ToastAction, ToastItem } from './types';

export { useToastLift } from './useToastLift';

export type { ToastAction, ToastItem } from './types';

export type { PreviewNotificationParams, ShowToast } from './toastContext';

const OPEN_NOTIFICATIONS_EVENT = 'goodboy:open-notifications';

type ToastProviderProps = {
  readonly children: ReactNode;
};

export const ToastProvider = ({ children }: ToastProviderProps) => {
  const [toasts, setToasts] = useState<ReadonlyArray<ToastItem>>([]);
  const toastsRef = useRef(toasts);
  toastsRef.current = toasts;
  const [lifts, setLifts] = useState<Readonly<Record<string, number>>>({});

  const pushToast = useCallback(
    (next: Omit<ToastItem, 'id' | 'count' | 'revision' | 'isCalendar'>) => {
      const item = { ...next, isCalendar: false };
      setToasts((prev) => {
        const match = prev.find((toast) => isSameToast({ a: toast, b: item }));
        if (match !== undefined) {
          return prev.map((toast) =>
            toast.id === match.id
              ? {
                  ...toast,
                  ...(next.notificationIds === undefined
                    ? {}
                    : {
                        title: next.title,
                        message: next.message,
                        context: next.context,
                        action: next.action,
                      }),
                  notificationIds: mergedIdsOf({
                    a: toast.notificationIds,
                    b: next.notificationIds,
                  }),
                  onDismiss: mergedDismissOf({ a: toast.onDismiss, b: next.onDismiss }),
                  count: toast.count + 1,
                  revision: toast.revision + 1,
                }
              : toast,
          );
        }
        return [...prev, { ...item, id: crypto.randomUUID(), count: 1, revision: 0 }];
      });
    },
    [],
  );

  const showCalendarNotice = useCallback((notice: ShowCalendarNoticeParams) => {
    setToasts((prev) => withCalendarNotice({ toasts: prev, notice }));
  }, []);

  const removeCalendarNotice = useCallback(({ key }: RemoveCalendarNoticeParams) => {
    setToasts((prev) =>
      prev.some((toast) => toast.isCalendar && toast.dedupeKey === key)
        ? prev.filter((toast) => !(toast.isCalendar && toast.dedupeKey === key))
        : prev,
    );
  }, []);

  const showToast = useCallback(
    ({
      dedupeKey,
      kind,
      message,
      title,
      context,
      persist,
      durationMs,
      action,
      onDismiss,
    }: ShowToastParams) => {
      pushToast({
        dedupeKey,
        kind,
        message,
        title,
        context,
        persist: persist === true,
        ...(durationMs !== undefined && { durationMs }),
        action,
        onDismiss,
      });
    },
    [pushToast],
  );

  const previewNotification = useCallback(
    ({
      severity,
      title,
      message,
      context,
      action,
      persist,
      onDismiss,
      dedupeKey,
      notificationIds,
    }: PreviewNotificationParams) => {
      pushToast({
        dedupeKey,
        notificationIds,
        kind: severity,
        title,
        message,
        context,
        action,
        persist,
        onDismiss,
      });
    },
    [pushToast],
  );

  const removeToasts = useCallback(({ ids }: { ids: ReadonlySet<string> }) => {
    toastsRef.current.filter((toast) => ids.has(toast.id)).forEach((toast) => toast.onDismiss?.());
    setToasts((prev) => prev.filter((toast) => !ids.has(toast.id)));
  }, []);

  const removeToast = useCallback(
    ({ dedupeKey }: RemoveToastParams) =>
      setToasts((prev) =>
        prev.some((toast) => toast.dedupeKey === dedupeKey)
          ? prev.filter((toast) => toast.dedupeKey !== dedupeKey)
          : prev,
      ),
    [],
  );

  const removeNotificationIds = useCallback(({ ids }: RemoveNotificationIdsParams) => {
    const dropped = toastsRef.current.filter((toast) => {
      const held = toast.notificationIds;
      return held !== undefined && held.length > 0 && held.every((id) => ids.has(id));
    });
    dropped.forEach((toast) => toast.onDismiss?.());
    setToasts((prev) => toastsWithoutIds({ toasts: prev, ids }));
  }, []);

  const dismiss = useCallback(
    ({ id }: { id: string }) => removeToasts({ ids: new Set([id]) }),
    [removeToasts],
  );

  const openOverflow = useCallback(
    ({ suppressedIds }: { suppressedIds: ReadonlyArray<string> }) => {
      const backed = toastsRef.current
        .filter((toast) => suppressedIds.includes(toast.id))
        .filter((toast) => toast.notificationIds !== undefined && toast.notificationIds.length > 0)
        .map((toast) => toast.id);
      removeToasts({ ids: new Set(backed) });
      window.dispatchEvent(new CustomEvent(OPEN_NOTIFICATIONS_EVENT));
    },
    [removeToasts],
  );

  const setLift = useCallback(({ id, bottom }: SetLiftParams) => {
    setLifts((prev) => {
      if (bottom === null) {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      }
      if (prev[id] === bottom) {
        return prev;
      }
      return { ...prev, [id]: bottom };
    });
  }, []);

  const value = useMemo(
    () => ({
      showToast,
      removeToast,
      previewNotification,
      removeNotificationIds,
      showCalendarNotice,
      removeCalendarNotice,
    }),
    [
      showToast,
      removeToast,
      previewNotification,
      removeNotificationIds,
      showCalendarNotice,
      removeCalendarNotice,
    ],
  );
  const liftValue = useMemo(() => ({ setLift }), [setLift]);
  const liftValues = Object.values(lifts);
  const bottom = liftValues.length > 0 ? Math.max(...liftValues) : null;
  const placement = useToastPlacement({ isActive: toasts.length > 0, bottom });

  return (
    <ToastContext.Provider value={value}>
      <ToastLiftContext.Provider value={liftValue}>
        {children}
        <ToastStack
          toasts={toasts}
          bottom={bottom}
          placement={placement}
          onDismiss={dismiss}
          onOpenOverflow={openOverflow}
        />
      </ToastLiftContext.Provider>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (ctx === null) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
};
