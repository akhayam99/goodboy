import { maskKeys } from '../../../shared/utils/maskSecrets/maskKeys';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';
import { composeGoal } from '../shared/composeGoal';
import type { SlackMessage } from './client';
import { PRIVATE_SLACK_TITLES } from './PRIVATE_SLACK_TITLES';
import { slackMrkdwnToMarkdown } from './slackMrkdwnToMarkdown';

const GOAL_CHAR_CAP = 2000;
const UNKNOWN_AUTHOR = 'Someone';
const GAP = '\n\n';
const UNNAMED = 'Slack';

type Params = {
  readonly place: string | null;
  readonly isTalk?: boolean;
  readonly messages: ReadonlyArray<Pick<SlackMessage, 'userId' | 'text'>>;
  readonly userNames?: ReadonlyMap<string, string>;
};

type LinesParams = { readonly lines: ReadonlyArray<string> };

type HeadingParams = Required<Pick<Params, 'isTalk'>> & {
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

const headingOf = ({ isTalk, count, isWhole }: HeadingParams): string => {
  if (!isTalk) {
    return PRIVATE_SLACK_TITLES.thread;
  }
  if (isWhole) {
    return PRIVATE_SLACK_TITLES.talk;
  }
  return count === 1 ? 'The last Slack message' : `The last ${count} Slack messages`;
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
  const heading = headingOf({
    isTalk,
    count: kept.length,
    isWhole: kept.length === lines.length,
  });

  return composeGoal({
    heading: place === null ? heading : `${heading} in ${place}`,
    body: kept.join(GAP),
    capChars: GOAL_CHAR_CAP,
    source: { noun: isTalk ? 'conversation' : 'thread', reference: place ?? UNNAMED, url: null },
  });
};
