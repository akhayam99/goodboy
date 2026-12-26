import type { Tone } from '@goodboy/ui';

export type WorkState =
  | 'unread'
  | 'rebasing'
  | 'gone'
  | 'nothing-committed'
  | 'not-pushed'
  | 'no-request'
  | 'draft'
  | 'open'
  | 'checks-running'
  | 'checks-failing'
  | 'in-review'
  | 'changes-requested'
  | 'conflicts'
  | 'approved'
  | 'ready'
  | 'queued'
  | 'merged'
  | 'closed'
  | 'running'
  | 'needs-you'
  | 'failed'
  | 'idle';

export const WORK_STATE_TONE = {
  unread: 'neutral',
  rebasing: 'info',
  gone: 'warning',
  'nothing-committed': 'neutral',
  'not-pushed': 'neutral',
  'no-request': 'neutral',
  draft: 'draft',
  open: 'success',
  'checks-running': 'info',
  'checks-failing': 'danger',
  'in-review': 'success',
  'changes-requested': 'warning',
  conflicts: 'warning',
  approved: 'success',
  ready: 'success',
  queued: 'warning',
  merged: 'merged',
  closed: 'danger',
  running: 'info',
  'needs-you': 'warning',
  failed: 'danger',
  idle: 'neutral',
} as const satisfies Readonly<Record<WorkState, Tone>>;
