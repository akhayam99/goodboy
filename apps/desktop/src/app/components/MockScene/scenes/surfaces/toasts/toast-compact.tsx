import type { ComponentType } from 'react';
import { ToastCompactScene, type ToastCompactBackdrop } from './ToastCompactScene';
import type { ToastCompactSet } from './ToastCompactFirer';

type EntryParams = {
  readonly id: string;
  readonly set: ToastCompactSet;
  readonly backdrop: ToastCompactBackdrop;
};

const entry = ({
  id,
  set,
  backdrop,
}: EntryParams): ReadonlyArray<readonly [string, ComponentType]> =>
  (['light', 'dark'] as const).map(
    (theme) =>
      [
        theme === 'light' ? id : `${id}-dark`,
        () => <ToastCompactScene set={set} backdrop={backdrop} theme={theme} />,
      ] as const,
  );

export const TOAST_COMPACT_SCENES: Readonly<Record<string, ComponentType>> = Object.fromEntries([
  ...entry({ id: 'toast-compact-action', set: 'action', backdrop: 'plain' }),
  ...entry({ id: 'toast-compact-long', set: 'long', backdrop: 'plain' }),
  ...entry({ id: 'toast-compact-error', set: 'error', backdrop: 'plain' }),
  ...entry({ id: 'toast-compact-stacked', set: 'stacked', backdrop: 'plain' }),
  ...entry({ id: 'toast-compact-terminal', set: 'action', backdrop: 'terminal' }),
  ...entry({ id: 'toast-compact-browser', set: 'action', backdrop: 'browser' }),
  ...entry({ id: 'toast-compact-browser-page', set: 'action', backdrop: 'browser-page' }),
  ...entry({ id: 'toast-compact-calendar-link', set: 'calendar-link', backdrop: 'plain' }),
  ...entry({ id: 'toast-compact-reminder', set: 'reminder', backdrop: 'plain' }),
  ...entry({ id: 'toast-compact-last-minute', set: 'last-minute', backdrop: 'plain' }),
]);
