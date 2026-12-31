import { StatusDot } from '@goodboy/ui';
import type { TeamAnswerMark } from '../view/teamAnswerMarkOf';
import { TEAM_ANSWER_MARKS } from './TEAM_ANSWER_MARKS';

type Props = {
  readonly mark: TeamAnswerMark;
};

export const TeamAnswerDot = ({ mark }: Props) => {
  const { tone, label, isRunning } = TEAM_ANSWER_MARKS[mark];
  return <StatusDot tone={tone} size="sm" pulsing={isRunning} ariaLabel={label} />;
};
