import { useEffect, useRef } from 'react';
import { useToast } from '../../../../../../shared/components/Toast';

const noop = () => undefined;

export type ToastCompactSet =
  'action' | 'long' | 'error' | 'stacked' | 'calendar-link' | 'reminder' | 'last-minute';

type Props = {
  readonly set: ToastCompactSet;
};

export const ToastCompactFirer = ({ set }: Props) => {
  const { showToast, previewNotification, showCalendarNotice } = useToast();
  const hasFired = useRef(false);
  useEffect(() => {
    if (hasFired.current) {
      return;
    }
    hasFired.current = true;
    if (set === 'calendar-link') {
      showToast({
        kind: 'info',
        title: 'Agent started',
        message: 'An agent is rebasing this branch on main.',
      });
      showCalendarNotice({
        key: 'meeting:harborline-sync',
        at: Date.now() + 4 * 60_000,
        title: 'Harborline sync',
        announce: 'Harborline sync starts at 10:30',
        message: '10:30 · in 4m',
        onDismiss: noop,
        action: { label: 'Join call', variant: 'primary', onClick: noop },
        secondaryAction: { label: 'Remind me in 5m', variant: 'ghost', onClick: noop },
      });
      return;
    }
    if (set === 'reminder') {
      showCalendarNotice({
        key: 'reminder:northwind-notes',
        at: Date.now(),
        title: 'Send the Northwind notes',
        announce: 'Send the Northwind notes',
        message: 'Reminder from your list',
        onDismiss: noop,
      });
      return;
    }
    if (set === 'last-minute') {
      showCalendarNotice({
        key: 'meeting:harborline-sync',
        at: Date.now() + 42_000,
        title: 'Harborline sync',
        announce: 'Harborline sync starts in one minute',
        message: 'in 42s',
        onDismiss: noop,
        action: { label: 'Join call', variant: 'primary', onClick: noop },
        secondaryAction: { label: 'Remind me in 5m', variant: 'ghost', onClick: noop },
      });
      return;
    }
    if (set === 'action') {
      showToast({
        kind: 'info',
        title: 'Rebase started',
        message: 'An agent is rebasing this branch on main.',
        persist: true,
        action: { label: 'Open agent', onClick: noop },
      });
      return;
    }
    if (set === 'long') {
      showToast({
        kind: 'warning',
        title: 'Export is taking longer',
        message:
          'The ledger-core export to payments-api has been waiting on Northwind for more than a minute, so the refund batch for Harborline is still open and can be retried from the run page.',
        persist: true,
      });
      return;
    }
    if (set === 'error') {
      previewNotification({
        severity: 'error',
        title: 'Push to payments-api failed',
        message: 'The remote rejected the push.',
        persist: true,
        action: { label: 'Retry', onClick: noop },
      });
      return;
    }
    showToast({
      kind: 'success',
      title: 'Issue sent',
      message: 'Filed under your account.',
      persist: true,
    });
    showToast({
      kind: 'info',
      title: 'Rebase started',
      message: 'An agent is rebasing this branch on main.',
      persist: true,
      action: { label: 'Open agent', onClick: noop },
    });
    showToast({
      kind: 'warning',
      title: 'Export is taking longer',
      message: 'The ledger-core is still waiting on Northwind.',
      persist: true,
    });
    previewNotification({
      severity: 'error',
      title: 'Push to payments-api failed',
      message: 'The remote rejected the push.',
      persist: true,
      action: { label: 'Retry', onClick: noop },
    });
    const now = Date.now();
    showCalendarNotice({
      key: 'meeting:cascadia-standup',
      at: now + 2 * 60_000,
      title: 'Cascadia standup',
      announce: 'Cascadia standup starts at 10:30',
      message: '10:30 · in 2m',
      onDismiss: noop,
      action: { label: 'Open event', variant: 'secondary', onClick: noop },
    });
    showCalendarNotice({
      key: 'meeting:harborline-sync',
      at: now + 42_000,
      title: 'Harborline sync',
      announce: 'Harborline sync starts in one minute',
      message: 'in 42s',
      context: 'meet.google.com',
      onDismiss: noop,
      action: { label: 'Join call', variant: 'primary', onClick: noop },
      secondaryAction: { label: 'Remind me in 5m', variant: 'ghost', onClick: noop },
    });
  }, [set, showToast, previewNotification, showCalendarNotice]);
  return null;
};
