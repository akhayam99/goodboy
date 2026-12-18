import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { stepPath } from '../../diff/lib/fileOrder';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { diffFilePathsOf } from './diffFilePathsOf';
import { sessionLabelOf } from './sessionLabelOf';

type Args = {
  readonly session: SessionId;
};

type Params = {
  readonly id: string;
  readonly delta: 1 | -1;
  readonly verb: string;
  readonly edge: string;
  readonly phrases: CommandPhrases;
};

type OpenParams = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

type OpenDiff = {
  readonly worktreePath: string;
  readonly path: string;
};

const NOT_OPEN = 'Open the diff of a file first.';

const openDiffOf = ({ state, sessionId }: OpenParams): OpenDiff | null => {
  const open = state.drawer;
  if (open?.kind !== 'file-diff' || open.sessionId !== sessionId) {
    return null;
  }
  const { source, path } = open.payload;
  if (source.kind !== 'worktree' || path === null) {
    return null;
  }
  return { worktreePath: source.worktreePath, path };
};

export const diffStepFileCommand = ({ id, delta, verb, edge, phrases }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<Args>({
    command: {
      id,
      area: 'changes',
      page: 'anywhere',
      args: { session: { kind: 'session', isScreenDefault: true } },
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      pre: ({ args, state }) =>
        openDiffOf({ state, sessionId: args.session }) === null ? { reason: NOT_OPEN } : null,
      describe: ({ args, state }) =>
        `${verb} in ${sessionLabelOf({ state, sessionId: args.session })}`,
      run: async ({ args, env }) => {
        const open = openDiffOf({ state: env.getState(), sessionId: args.session });
        if (open === null) {
          return { isOk: false, reason: NOT_OPEN };
        }
        const found = await diffFilePathsOf({ state: env.getState(), sessionId: args.session });
        if (!found.isFound) {
          return { isOk: false, reason: found.reason };
        }
        if (found.worktreePath !== open.worktreePath) {
          return { isOk: false, reason: 'The changes on screen moved to another folder.' };
        }
        const target = stepPath({
          order: found.paths,
          from: open.path,
          delta,
          accepts: () => true,
        });
        if (target === null) {
          return { isOk: false, reason: edge };
        }
        env.getState().openDrawer({
          kind: 'file-diff',
          sessionId: args.session,
          payload: { source: { kind: 'worktree', worktreePath: open.worktreePath }, path: target },
        });
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      },
    },
  });
