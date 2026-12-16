import { brandId, type SessionId } from '@goodboy/types';
import { DIFF_KIND } from '../../actions/kinds/diff';
import { diffTargetOf } from '../../diff/diffTargetOf';
import { warmDiffTarget } from '../../diff/warmDiffTarget';
import { branchPlace } from '../../../store/slices/navigation/place';
import { selectDisplayedMount } from '../../../store/slices/project-mounts/selectors';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly phrases: CommandPhrases;
  readonly undo?: CommandUndo;
  readonly unchanged?: string;
  readonly restoredText?: string;
  readonly keptNoun?: string;
  readonly isOnBranchPage?: boolean;
};

const NOT_READ = 'The branch status is not read yet. Open its changes and say it again.';

export const diffActionCommand = ({
  actionId,
  verb,
  effect,
  phrases,
  undo = 'none',
  unchanged,
  restoredText,
  keptNoun,
  isOnBranchPage,
}: Params): AnyVoiceCommand => {
  const base = commandFromAction<SessionArg>({
    actions: DIFF_KIND.actions,
    actionId,
    area: 'changes',
    page: 'anywhere',
    args: { session: { kind: 'session', isScreenDefault: true } },
    effect,
    undo,
    phrases,
    target: ({ args, state }) => diffTargetOf({ state, sessionId: args.session }),
    describe: ({ args, state }) => {
      const branch = selectDisplayedMount({ state, sessionId: args.session })?.branch ?? null;
      return branch === null
        ? `${verb} in ${sessionLabelOf({ state, sessionId: args.session })}`
        : `${verb} ${branch}`;
    },
    touched: ({ args }) => [{ kind: 'session', id: args.session }],
    ...(unchanged === undefined ? {} : { unchanged }),
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(keptNoun === undefined ? {} : { keptNoun }),
  });
  return {
    ...base,
    prepare: async ({ env }) => {
      const state = env.getState();
      const sessionId = state.voicePlan?.screen.sessionId ?? null;
      if (sessionId === null) {
        return;
      }
      await warmDiffTarget({ state, sessionId });
    },
    pre: ({ args, state }) => {
      const session = args['session'];
      if (typeof session !== 'string') {
        return base.pre({ args, state });
      }
      const target = diffTargetOf({ state, sessionId: brandId<SessionId>({ value: session }) });
      if (target !== null && target.status === null) {
        return { reason: NOT_READ };
      }
      return base.pre({ args, state });
    },
    ...(isOnBranchPage === true
      ? {
          run: async ({ args, env, seen, key }) => {
            const session = args['session'];
            const state = env.getState();
            const mount =
              typeof session === 'string'
                ? selectDisplayedMount({ state, sessionId: brandId<SessionId>({ value: session }) })
                : null;
            if (mount !== null) {
              state.navigate({
                to: branchPlace({
                  sessionId: mount.sessionId,
                  mountPath: mount.worktreePath,
                  tab: 'pr',
                }),
              });
            }
            return base.run({
              args,
              env,
              ...(seen === undefined ? {} : { seen }),
              ...(key === undefined ? {} : { key }),
            });
          },
        }
      : {}),
  };
};
