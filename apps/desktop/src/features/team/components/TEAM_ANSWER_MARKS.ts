import type { StatusDotProps } from '@goodboy/ui';
import type { TeamAnswerMark } from '../view/teamAnswerMarkOf';

type Mark = {
  readonly tone: StatusDotProps['tone'];
  readonly label: string;
  readonly isRunning: boolean;
};

export const TEAM_ANSWER_MARKS = {
  running: { tone: 'info', label: 'Your question is running', isRunning: true },
  ready: { tone: 'success', label: 'Your answer is ready', isRunning: false },
  failed: { tone: 'danger', label: 'Your question failed', isRunning: false },
  'look-running': { tone: 'info', label: 'An analysis is running', isRunning: true },
  'look-waiting': { tone: 'warning', label: 'An analysis waits for you', isRunning: false },
  'look-ready': { tone: 'success', label: 'An analysis is ready', isRunning: false },
  'look-failed': { tone: 'danger', label: 'An analysis failed', isRunning: false },
} as const satisfies Record<TeamAnswerMark, Mark>;
