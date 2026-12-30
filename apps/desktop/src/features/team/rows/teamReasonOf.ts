import { isTeamTalkChannel } from './isTeamTalkChannel';
import type { TeamReason, TeamThreadView } from './teamRowTypes';
import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channel: Pick<TeamChannel, 'kind'>;
  readonly thread: TeamThreadView;
  readonly userId: string;
  readonly myGroupIds: ReadonlyArray<string>;
};

type NamedParams = {
  readonly text: string;
  readonly mark: string;
};

const isNamedIn = ({ text, mark }: NamedParams): boolean =>
  text.includes(`<${mark}>`) || text.includes(`<${mark}|`);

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
    const { text } = message;
    if (isTalk) {
      reason = { why: 'direct', message };
      continue;
    }
    if (userId !== '' && isNamedIn({ text, mark: `@${userId}` })) {
      reason = { why: 'named', message };
      continue;
    }
    if (myGroupIds.some((id) => isNamedIn({ text, mark: `!subteam^${id}` }))) {
      reason = { why: 'group', message };
      continue;
    }
    if (isFirstAnswer) {
      reason = { why: 'answered', message };
    }
  }
  return reason;
};
