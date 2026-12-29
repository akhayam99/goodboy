import type { TeamAgentWrite } from '@goodboy/types';
import type { TeamMessage } from './teamSnapshot';

type Params = {
  readonly message: TeamMessage;
  readonly userId: string;
  readonly writes: ReadonlyArray<TeamAgentWrite>;
};

export const teamOwnReactionsOf = ({ message, userId, writes }: Params): ReadonlyArray<string> => {
  const names = message.reactions
    .filter((reaction) => userId !== '' && reaction.users.includes(userId))
    .map((reaction) => reaction.name);
  if (names.length === 0) {
    return names;
  }
  const agentNames = writes
    .filter((write) => write.kind === 'reaction' && write.afterTs === message.ts)
    .map((write) => write.emoji);
  const unmatched = agentNames.filter((name) => name === null || !names.includes(name));
  return names.filter((name) => !agentNames.includes(name)).slice(unmatched.length);
};
