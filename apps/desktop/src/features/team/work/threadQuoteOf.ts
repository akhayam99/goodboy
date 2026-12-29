import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskKeys } from '../../../shared/utils/maskSecrets/maskKeys';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';
import { slackMrkdwnToMarkdown } from '../../integrations/slack/slackMrkdwnToMarkdown';
import { cleanAnswerText } from '../../mail/work/cleanAnswerText';
import type { TeamAuthor, TeamThreadMessage } from '../rows/teamRowTypes';
import { teamFaceOf } from '../view/teamFaceOf';
import type { TeamWords } from '../view/teamWordsTypes';

type Params = {
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly words: TeamWords;
  readonly isTalk: boolean;
};

type MessageParams = {
  readonly message: TeamThreadMessage;
  readonly words: TeamWords;
};

type CoverParams = {
  readonly newest: number;
  readonly hasFirst: boolean;
};

type ThreadQuote = {
  readonly text: string;
  readonly cover: string | null;
};

const MAX_ALL = 14_000;
const MAX_ONE = 4000;
const GAP = '\n\n';
const MISSING_ROOM = 40;
const WRITERS: Readonly<Record<TeamAuthor, string>> = {
  me: 'a Slack message, written by the person',
  agent: 'a Slack message, written by an agent of the person',
  person: 'a Slack message',
  robot: 'a Slack message, written by an app',
};

const messageBlockOf = ({ message, words }: MessageParams): string => {
  const { ts, text, fileNames, author } = message;
  const { userNames, channelNames, emoji } = words;
  const at = new Date(Number(ts) * 1000).toISOString().slice(0, 16).replace('T', ' ');
  const whole = cleanAnswerText({
    text: [
      `From: ${teamFaceOf({ person: message, words }).name}`,
      `Date: ${at} UTC`,
      ...(fileNames.length === 0 ? [] : [`Files, not read: ${fileNames.join(', ')}`]),
      '',
      slackMrkdwnToMarkdown({ text: maskKeys({ text }), userNames, channelNames, emoji }),
    ].join('\n'),
  });
  const masked = maskMailSecrets({ text: whole });
  const source = WRITERS[author];
  return untrustedBlock({
    source: masked.length > MAX_ONE ? `${source}, its end left out` : source,
    text: cutText({ text: masked, max: MAX_ONE }),
  });
};

const coverOf = ({ newest, hasFirst }: CoverParams): string => {
  const last = newest === 1 ? 'the last message' : `the last ${newest} messages`;
  if (!hasFirst) {
    return last;
  }
  return newest === 1 ? 'the first and the last message' : `the first and ${last}`;
};

export const threadQuoteOf = ({ messages, words, isTalk }: Params): ThreadQuote => {
  const head = isTalk ? undefined : messages[0];
  const others = head === undefined ? messages : messages.slice(1);
  const first = head === undefined ? [] : [messageBlockOf({ message: head, words })];
  const newest: Array<string> = [];
  let left = MAX_ALL - MISSING_ROOM - first.join('').length;
  for (const message of [...others].reverse()) {
    const quoted = messageBlockOf({ message, words });
    left -= quoted.length + GAP.length;
    if (left < 0) {
      break;
    }
    newest.unshift(quoted);
  }
  const missing = others.length - newest.length;
  if (missing === 0) {
    return { text: [...first, ...newest].join(GAP), cover: null };
  }
  return {
    text: [...first, `Messages left out here: ${missing}.`, ...newest].join(GAP),
    cover: coverOf({ newest: newest.length, hasFirst: first.length > 0 }),
  };
};
