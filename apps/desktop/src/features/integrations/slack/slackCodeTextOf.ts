import { slackEntityOf, type SlackEntityNames } from './slackEntityOf';
import { slackUnescaped } from './slackUnescaped';

type Params = SlackEntityNames & {
  readonly code: string;
};

const ENTITY_PATTERN = /<((?:https?:|mailto:|[@#!])[^<>\n]*)>/gi;

export const slackCodeTextOf = ({ code, ...names }: Params): string =>
  slackUnescaped({
    text: code.replace(
      ENTITY_PATTERN,
      (_whole: string, body: string) => slackEntityOf({ body, ...names }).text,
    ),
  });
