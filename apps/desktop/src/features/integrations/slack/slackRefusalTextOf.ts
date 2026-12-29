import { toCommandError } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly error: unknown;
};

type Line = {
  readonly word: string;
  readonly text: string;
};

const LINES: ReadonlyArray<Line> = [
  { word: 'not_in_channel', text: 'Join this channel in Slack first.' },
  { word: 'channel_not_found', text: "Slack can't find this channel." },
  { word: 'thread_not_found', text: "Slack can't find this thread." },
  { word: 'message_not_found', text: "Slack can't find this message." },
  { word: 'is_archived', text: 'This channel is archived.' },
  { word: 'msg_too_long', text: 'This reply is too long for Slack.' },
  { word: 'thread_locked', text: 'This thread is locked.' },
  { word: 'invalid_name', text: "This Slack doesn't have that emoji." },
];

const TEXT_BY_KIND: ReadonlyMap<string, string> = new Map([
  ['rate_limited', 'Slack asks to wait a moment.'],
  ['auth', 'Slack refused your key. Update it in Accounts.'],
  ['no_token', 'Slack refused your key. Update it in Accounts.'],
  ['credential', 'Slack refused your key. Update it in Accounts.'],
  ['secret', 'Slack refused your key. Update it in Accounts.'],
  ['api', 'Slack refused this.'],
  ['not_found', 'Slack refused this.'],
  ['http', "Slack doesn't answer."],
  ['timeout', "Slack doesn't answer."],
  ['shape', "Slack doesn't answer."],
]);

export const slackRefusalTextOf = ({ error }: Params): string => {
  const { kind, message } = toCommandError(error);
  return (
    LINES.find(({ word }) => message.includes(word))?.text ??
    TEXT_BY_KIND.get(kind) ??
    'Nothing was sent. Try again.'
  );
};
