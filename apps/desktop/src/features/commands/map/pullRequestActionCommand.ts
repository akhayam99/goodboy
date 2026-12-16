import { PULL_REQUEST_WITH_REMINDER_KIND } from '../../actions/kinds/pullRequestWithReminder';
import type { ArgSchema } from '../argSchema';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import type { PullRequestArg } from './pullRequestArg';
import { pullRequestHeadOf } from './pullRequestHeadOf';
import { pullRequestLabelOf } from './pullRequestLabelOf';
import { pullRequestTargetOf } from './pullRequestTargetOf';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

type ChoiceParams<A> = {
  readonly args: A;
};

type Params<A extends PullRequestArg> = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly args: ArgSchema<A>;
  readonly phrases: CommandPhrases;
  readonly choice?: (params: ChoiceParams<A>) => string | null;
  readonly isHeadGuarded?: boolean;
  readonly unchanged?: string;
  readonly keptNoun?: string;
};

export const pullRequestActionCommand = <A extends PullRequestArg>({
  actionId,
  verb,
  effect,
  risk,
  args,
  phrases,
  choice,
  isHeadGuarded,
  unchanged,
  keptNoun,
}: Params<A>): AnyVoiceCommand => {
  const base = commandFromAction<A>({
    actions: PULL_REQUEST_WITH_REMINDER_KIND.actions,
    actionId,
    area: 'pullRequests',
    page: 'anywhere',
    args,
    effect,
    ...(risk === undefined ? {} : { risk }),
    undo: 'none',
    phrases,
    target: ({ args: given, state }) => pullRequestTargetOf({ state, pr: given.pullRequest }),
    describe: ({ args: given, state }) =>
      `${verb} ${pullRequestLabelOf({ state, pr: given.pullRequest })}`,
    touched: ({ args: given }) => [
      { kind: 'pullRequest', id: `${given.pullRequest.repo}#${given.pullRequest.number}` },
    ],
    ...(choice === undefined ? {} : { choice }),
    ...(unchanged === undefined ? {} : { unchanged }),
    ...(keptNoun === undefined ? {} : { keptNoun }),
  });
  if (isHeadGuarded !== true) {
    return base;
  }
  return {
    ...base,
    seen: ({ args: given, state }): ResolvedArgs => {
      const pr = given['pullRequest'];
      if (typeof pr !== 'object') {
        return {};
      }
      return { headSha: pullRequestHeadOf({ state, pr }) };
    },
    run: async ({ args: given, env, seen, key }) => {
      const pr = given['pullRequest'];
      const seenHead = seenTextOf({ seen, name: 'headSha' });
      if (typeof pr !== 'object' || seenHead === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      if (pullRequestHeadOf({ state: env.getState(), pr }) !== seenHead) {
        return {
          isOk: false,
          reason: 'The pull request got new commits since you saw it. Say it again.',
        };
      }
      return base.run({
        args: given,
        env,
        ...(seen === undefined ? {} : { seen }),
        ...(key === undefined ? {} : { key }),
      });
    },
  };
};
