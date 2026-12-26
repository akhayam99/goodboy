import type { PendingMessageAction } from '../../auto/chat/pendingMessageOf';

export const QUEUED_ACTION_LABEL: Readonly<Record<PendingMessageAction, string>> = {
  sendNow: 'Send now',
  raiseLimit: 'Change limit',
  retry: 'Retry',
};
