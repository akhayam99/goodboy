import { useEffect, useRef } from 'react';
import { useToast } from '../../../../../../shared/components/Toast';

const noop = () => undefined;

export type ToastCompactSet = 'action' | 'long' | 'error' | 'stacked';

type Props = {
  readonly set: ToastCompactSet;
};

export const ToastCompactFirer = ({ set }: Props) => {
  const { showToast, previewNotification } = useToast();
  const hasFired = useRef(false);
  useEffect(() => {
    if (hasFired.current) {
      return;
    }
    hasFired.current = true;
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
    previewNotification({
      severity: 'error',
      title: 'Push to payments-api failed',
      message: 'The remote rejected the push.',
      persist: true,
    });
  }, [set, showToast, previewNotification]);
  return null;
};
