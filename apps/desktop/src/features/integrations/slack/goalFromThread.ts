import { maskKeys } from '../../../shared/utils/maskSecrets/maskKeys';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';
import { composeGoal } from '../shared/composeGoal';
import type { SlackMessage } from './client';
import { slackMrkdwnToMarkdown } from './slackMrkdwnToMarkdown';

const GOAL_CHAR_CAP = 2000;
const UNKNOWN_AUTHOR = 'Someone';
const GAP = '\n\n';

type Params = {
  readonly place: string;
  readonly isTalk?: boolean;
  readonly messages: ReadonlyArray<Pick<SlackMessage, 'userId' | 'text'>>;
  readonly userNames?: ReadonlyMap<string, string>;
};

type LinesParams = { readonly lines: ReadonlyArray<string> };

type HeadingParams = Required<Pick<Params, 'place' | 'isTalk'>> & {
  readonly count: number;
  readonly isWhole: boolean;
};

const newestOf = ({ lines }: LinesParams): ReadonlyArray<string> => {
  const kept: Array<string> = [];
  let left = GOAL_CHAR_CAP;
  for (const line of [...lines].reverse()) {
    if (kept.length > 0 && line.length > left) {
      break;
    }
    kept.unshift(line);
    left -= line.length + GAP.length;
  }
  return kept;
};

const headingOf = ({ place, isTalk, count, isWhole }: HeadingParams): string => {
  if (!isTalk) {
    return `Slack thread in ${place}`;
  }
  if (isWhole) {
    return `Slack messages with ${place}`;
  }
  return count === 1
    ? `The last Slack message with ${place}`
    : `The last ${count} Slack messages with ${place}`;
};

export const goalFromThread = ({ place, isTalk = false, messages, userNames }: Params): string => {
  const lines = messages
    .map((message) => {
      const author =
        message.userId != null
          ? (userNames?.get(message.userId) ?? message.userId)
          : UNKNOWN_AUTHOR;
      const text = maskMailSecrets({
        text: slackMrkdwnToMarkdown({
          text: maskKeys({ text: message.text }),
          ...(userNames != null && { userNames }),
        }),
      }).trim();
      if (text === '') {
        return '';
      }
      return `${author}: ${text}`;
    })
    .filter((line) => line !== '');
  const kept = isTalk ? newestOf({ lines }) : lines;

  return composeGoal({
    heading: headingOf({
      place,
      isTalk,
      count: kept.length,
      isWhole: kept.length === lines.length,
    }),
    body: kept.join(GAP),
    capChars: GOAL_CHAR_CAP,
    source: { noun: isTalk ? 'conversation' : 'thread', reference: place, url: null },
  });
};
