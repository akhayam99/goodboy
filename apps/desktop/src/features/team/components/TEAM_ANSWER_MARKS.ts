import type { StatusDotProps } from '@goodboy/ui';
import type { TeamAnswerMark } from '../view/teamAnswerMarkOf';

export const TEAM_ANSWER_MARKS = {
  running: { tone: 'info', label: 'Your question is running' },
  ready: { tone: 'success', label: 'Your answer is ready' },
  failed: { tone: 'danger', label: 'Your question failed' },
} as const satisfies Record<
  TeamAnswerMark,
  { readonly tone: StatusDotProps['tone']; readonly label: string }
>;
