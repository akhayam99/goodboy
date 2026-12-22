import type { SessionId } from '@goodboy/types';
import type { PullRequestRef } from '../resolvedArgs';
import { prChecksAnswerOf } from '../answers/prChecksAnswerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';
import { pullRequestLabelOf } from './pullRequestLabelOf';
import { sessionLabelOf } from './sessionLabelOf';

type Args = {
  readonly session?: SessionId;
  readonly pullRequest?: PullRequestRef;
};

export const ASK_PR_CHECKS: AnyVoiceCommand = askCommand<Args>({
  id: 'ask.prChecks',
  args: {
    session: { kind: 'session', isOptional: true, isScreenDefault: true },
    pullRequest: { kind: 'pullRequest', isOptional: true },
  },
  phrases: {
    it: [
      'la PR è verde',
      'la PR aperta è verde',
      'i check sono verdi',
      'quali pull request sono aperte',
      'le pull request aperte',
    ],
    en: [
      'is the PR green',
      'is the open PR green',
      'is my open PR green',
      'are the checks green',
      'which pull requests are open',
      'list my open pull requests',
      'the open pull requests',
    ],
    es: ['está verde la PR'],
    fr: ['la PR est verte'],
    de: ['ist der PR grün'],
  },
  describe: ({ args, state }) => {
    if (args.pullRequest !== undefined) {
      return `Checks of ${pullRequestLabelOf({ state, pr: args.pullRequest })}`;
    }
    return args.session === undefined
      ? 'Checks of the open pull requests'
      : `Checks of ${sessionLabelOf({ state, sessionId: args.session })}`;
  },
  answer: ({ args, state, now }) =>
    prChecksAnswerOf({
      state,
      sessionId: args.session ?? null,
      pullRequest: args.pullRequest ?? null,
      now,
    }),
});
