import type { FailoverCause } from './failover';

const REASON_OF: Readonly<Record<FailoverCause, string>> = {
  authentication: 'its sign-in ended',
  usage_limit: 'it ran out of quota',
  rate_limit: 'it was rate limited',
  unreachable: 'it could not be reached',
  model_not_available: 'its model is not on this account',
};

export type FailoverAnswered = Readonly<{
  question: string;
  answer: string;
  report: string | null;
}>;

type Params = Readonly<{
  failure: FailoverCause;
  brief: string;
  tail: string | null;
  answered?: FailoverAnswered | null;
}>;

export const composeFailoverKickoff = ({
  failure,
  brief,
  tail,
  answered = null,
}: Params): string => {
  const sections = [
    `The provider you ran on stopped, and ${REASON_OF[failure]}. That is not about your work. You go on from where you stopped, on another provider. Your files are still in the worktree: read what is there before you change anything, and do not start over.`,
    'Here is what you were given.',
    brief,
  ];
  if (answered !== null) {
    sections.push(
      `**You asked** ${answered.question}`,
      `**The answer you got** ${answered.answer}`,
    );
    if (answered.report !== null && answered.report !== '') {
      sections.push(`**What you reported before the question** ${answered.report}`);
    }
  }
  if (tail !== null && tail !== '') {
    sections.push(`**Where you stopped** ${tail}`);
  }
  return sections.join('\n\n');
};
