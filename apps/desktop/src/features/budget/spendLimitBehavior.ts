import type { SessionBudgetOnExceed } from '@goodboy/types';

export const SPEND_LIMIT_BEHAVIOR_LABEL: Readonly<Record<SessionBudgetOnExceed, string>> = {
  pause: 'Pauses runs',
  warn: 'Only warns',
};
