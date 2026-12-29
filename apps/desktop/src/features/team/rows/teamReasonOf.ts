import type { TeamReason, TeamThreadView } from './teamRowTypes';

type Params = {
  readonly thread: TeamThreadView;
  readonly userId: string;
};

export const teamReasonOf = ({ thread, userId }: Params): TeamReason | null => {
  let reason: TeamReason | null = null;
  let answered: Set<string> | null = null;
  for (const message of thread.messages) {
    if (message.author === 'me' || message.author === 'agent') {
      answered = new Set();
      continue;
    }
    if (message.author !== 'person' || message.userId === null) {
      continue;
    }
    const isFirstAnswer = answered !== null && !answered.has(message.userId);
    answered?.add(message.userId);
    const isNamed =
      userId !== '' &&
      (message.text.includes(`<@${userId}>`) || message.text.includes(`<@${userId}|`));
    if (isNamed || isFirstAnswer) {
      reason = { why: isNamed ? 'named' : 'answered', message };
    }
  }
  return reason;
};
