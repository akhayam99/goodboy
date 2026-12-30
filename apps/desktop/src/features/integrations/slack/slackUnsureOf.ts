import { toCommandError } from '../../../shared/lib/invokeCommand';
import type { SlackRefusal } from './slackRefusalTypes';

type Params = {
  readonly error: unknown;
};

export const slackUnsureOf = ({ error }: Params): SlackRefusal => ({
  text:
    toCommandError(error).kind === 'blocked'
      ? "Slack didn't answer this itself. It may have been sent."
      : "Slack didn't answer. It may have been sent.",
  fix: 'open-in-slack',
  canSendAgain: true,
});
