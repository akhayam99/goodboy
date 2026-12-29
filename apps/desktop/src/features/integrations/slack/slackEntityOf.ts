import { slackDateTextOf } from './slackDateTextOf';

export type SlackEntityNames = {
  readonly userNames: ReadonlyMap<string, string>;
  readonly channelNames: ReadonlyMap<string, string>;
};

export type SlackEntity = {
  readonly text: string;
  readonly url: string | null;
};

type Params = SlackEntityNames & {
  readonly body: string;
};

type PartsParams = {
  readonly body: string;
};

type Parts = {
  readonly target: string;
  readonly label: string;
};

type CommandParams = {
  readonly parts: Parts;
};

type WordsParams = {
  readonly text: string;
};

const WEB_LINK_PATTERN = /^https?:/i;
const SCHEME_PATTERN = /^(?:mailto|tel):/i;

const entityPartsOf = ({ body }: PartsParams): Parts => {
  const bar = body.indexOf('|');
  if (bar < 0) {
    return { target: body, label: '' };
  }
  return { target: body.slice(0, bar), label: body.slice(bar + 1) };
};

const withoutLink = ({ text }: WordsParams): SlackEntity => ({ text, url: null });

const commandEntityOf = ({ parts: { target, label } }: CommandParams): SlackEntity => {
  const [command = '', argument = '', format = '', link = ''] = target.slice(1).split('^');
  if (command === 'date') {
    const text = slackDateTextOf({ seconds: argument, format }) ?? label;
    return {
      text: text === '' ? 'a date' : text,
      url: WEB_LINK_PATTERN.test(link) ? link : null,
    };
  }
  if (label !== '') {
    return withoutLink({ text: label.startsWith('@') ? label : `@${label}` });
  }
  return withoutLink({ text: command === 'subteam' ? 'a group' : `@${command}` });
};

export const slackEntityOf = ({ body, userNames, channelNames }: Params): SlackEntity => {
  const parts = entityPartsOf({ body });
  const { target, label } = parts;
  if (target.startsWith('@')) {
    const name = userNames.get(target.slice(1)) ?? label;
    return withoutLink({ text: name === '' ? 'someone' : `@${name}` });
  }
  if (target.startsWith('#')) {
    const name = channelNames.get(target.slice(1)) ?? label;
    return withoutLink({ text: name === '' ? 'a channel' : `#${name}` });
  }
  if (target.startsWith('!')) {
    return commandEntityOf({ parts });
  }
  return {
    text: label === '' ? target.replace(SCHEME_PATTERN, '') : label,
    url: WEB_LINK_PATTERN.test(target) ? target : null,
  };
};
