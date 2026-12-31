import { maskKeys } from '../../../shared/utils/maskSecrets/maskKeys';
import { harmlessTaskTextOf } from '../../tracker-create/harmlessTaskTextOf';
import type { TaskSource } from '../../tracker-create/trackerCreateTypes';
import { TEAM_TALK } from '../rows/TEAM_TALK';
import { teamLineOf } from '../view/teamLineOf';
import { teamSpotOf } from '../view/teamSpotOf';
import type { TeamThreadText } from './teamChatTypes';
import { threadQuoteOf } from './threadQuoteOf';

type Params = TeamThreadText & {
  readonly permalink: string;
  readonly analysis?: string | null;
};

const MAX_LINE = 20_000;

export const threadTaskSourceOf = ({
  workspaceId,
  thread,
  messages,
  words,
  permalink,
  analysis = null,
}: Params): TaskSource => {
  const isTalk = thread.threadTs === TEAM_TALK;
  const named = isTalk ? messages.at(-1) : messages[0];
  const { text, cover } = threadQuoteOf({ messages, words, isTalk });
  const spot = teamSpotOf({ channelId: thread.channelId, words });
  return {
    kind: 'slack',
    workspaceId,
    isPublic: words.channelWith.get(thread.channelId)?.kind === 'public',
    permalink,
    title: teamLineOf({
      text: maskKeys({ text: named?.text ?? '' }),
      fileNames: named?.fileNames ?? [],
      words,
      maxLength: MAX_LINE,
    }),
    quote: text,
    quoteName: cover ?? (isTalk ? 'these messages' : 'this thread'),
    ...(analysis !== null && { analysis: harmlessTaskTextOf({ text: analysis }) }),
    linkName: `the ${isTalk ? 'messages' : 'thread'} ${spot.isTalk ? 'with' : 'in'} ${spot.label}`,
  };
};
