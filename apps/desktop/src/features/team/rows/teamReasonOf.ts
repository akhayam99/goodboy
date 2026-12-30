import { isTeamTalkChannel } from './isTeamTalkChannel';
import { teamNamedWhyOf } from './teamNamedWhyOf';
import type { TeamReason, TeamThreadView } from './teamRowTypes';
import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channel: Pick<TeamChannel, 'kind'>;
  readonly thread: TeamThreadView;
  readonly userId: string;
  readonly myGroupIds: ReadonlyArray<string>;
};

export const teamReasonOf = ({
  channel,
  thread,
  userId,
  myGroupIds,
}: Params): TeamReason | null => {
  const isTalk = isTeamTalkChannel({ channel });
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
    if (isTalk) {
      reason = { why: 'direct', message };
      continue;
    }
    const why = teamNamedWhyOf({ text: message.text, userId, myGroupIds });
    if (why !== null) {
      reason = { why, message };
      continue;
    }
    if (isFirstAnswer) {
      reason = { why: 'answered', message };
    }
  }
  return reason;
};
