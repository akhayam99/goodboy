import { brandId, type SessionId } from '@goodboy/types';
import { REVIEW_COMMENT_KIND } from '../../actions/kinds/reviewComment';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandUndo } from '../commandUndo';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { reviewCommentSeenOf } from './reviewCommentSeenOf';
import type { ReviewThreadArg } from './reviewThreadArg';
import { REVIEW_THREAD_ARGS } from './reviewThreadArgs';
import { reviewThreadLabelOf } from './reviewThreadLabelOf';
import { withSeenGuard } from './withSeenGuard';

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly phrases: CommandPhrases;
  readonly undo?: CommandUndo;
  readonly isSeenGuarded?: boolean;
  readonly unchanged?: string;
  readonly restoredText?: string;
  readonly keptNoun?: string;
};

type ThreadOfParams = {
  readonly args: ResolvedArgs;
};

const threadArgOf = ({ args }: ThreadOfParams): ReviewThreadArg | null => {
  const session = args['session'];
  const thread = args['thread'];
  if (typeof session !== 'string' || typeof thread !== 'string') {
    return null;
  }
  return { session: brandId<SessionId>({ value: session }), thread };
};

const REVISED = 'The comment changed since you saw it. Say it again.';

export const reviewCommentActionCommand = ({
  actionId,
  verb,
  effect,
  phrases,
  undo = 'none',
  isSeenGuarded,
  unchanged,
  restoredText,
  keptNoun,
}: Params): AnyVoiceCommand => {
  const base = commandFromAction<ReviewThreadArg>({
    actions: REVIEW_COMMENT_KIND.actions,
    actionId,
    area: 'reviews',
    page: 'anywhere',
    args: REVIEW_THREAD_ARGS,
    effect,
    undo,
    phrases,
    target: ({ args }) => ({
      kind: 'reviewComment',
      sessionId: args.session,
      threadId: args.thread,
    }),
    describe: ({ args, state }) =>
      `${verb} ${reviewThreadLabelOf({ state, sessionId: args.session, threadId: args.thread })}`,
    touched: ({ args }) => [{ kind: 'reviewThread', id: args.thread }],
    ...(typeof undo === 'object'
      ? { inverseArgs: ({ args }) => ({ session: args.session, thread: args.thread }) }
      : {}),
    ...(unchanged === undefined ? {} : { unchanged }),
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(keptNoun === undefined ? {} : { keptNoun }),
  });
  if (isSeenGuarded !== true) {
    return base;
  }
  return withSeenGuard({
    command: base,
    seenOf: ({ args, state }) => {
      const given = threadArgOf({ args });
      return given === null ? null : reviewCommentSeenOf({ state, args: given });
    },
    changed: REVISED,
  });
};
