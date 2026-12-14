import type { ProviderFailureClass } from '../providers/availability/types';

const REASON_OF: Readonly<Record<ProviderFailureClass, string>> = {
  authentication: 'its sign-in ended',
  usage_limit: 'it ran out of quota',
  rate_limit: 'it was rate limited',
  unreachable: 'it could not be reached',
};

type Params = Readonly<{
  failure: ProviderFailureClass;
  brief: string;
  tail: string | null;
}>;

export const composeFailoverKickoff = ({ failure, brief, tail }: Params): string => {
  const sections = [
    `The provider you ran on stopped, and ${REASON_OF[failure]}. That is not about your work. You go on from where you stopped, on another provider. Your files are still in the worktree: read what is there before you change anything, and do not start over.`,
    'Here is what you were given.',
    brief,
  ];
  if (tail !== null && tail !== '') {
    sections.push(`**Where you stopped** ${tail}`);
  }
  return sections.join('\n\n');
};
