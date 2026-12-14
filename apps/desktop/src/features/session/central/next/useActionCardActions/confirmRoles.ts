import type { ConfirmRole } from '@goodboy/ui';
import type { SessionSuggestion } from '../../../../suggestions/types';

export const CONFIRM_ROLE: Partial<Record<SessionSuggestion['kind'], ConfirmRole>> = {
  'close-worktree': 'danger',
  'push-branch': 'danger',
};
