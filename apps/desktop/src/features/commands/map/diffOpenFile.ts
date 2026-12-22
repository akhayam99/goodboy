import type { SessionId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { diffFileMatchOf } from './diffFileMatchOf';
import { diffFilePathsOf } from './diffFilePathsOf';
import { sessionLabelOf } from './sessionLabelOf';

type Args = {
  readonly session: SessionId;
  readonly file: string;
};

const SHOWN_MATCHES = 3;

export const DIFF_OPEN_FILE: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'diff.openFile',
    area: 'changes',
    page: 'anywhere',
    args: { session: { kind: 'session', isScreenDefault: true }, file: { kind: 'text' } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['apri il diff di webhook.ts', 'mostrami il diff del file retryPolicy.ts'],
      en: ['open the diff of webhook.ts', 'show me the diff for retryPolicy.ts'],
    },
    pre: ({ args }) => (args.file.trim() === '' ? { reason: 'Say which file to open.' } : null),
    describe: ({ args, state }) =>
      `Open the diff of ${args.file} in ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env }) => {
      const found = await diffFilePathsOf({ state: env.getState(), sessionId: args.session });
      if (!found.isFound) {
        return { isOk: false, reason: found.reason };
      }
      const matches = diffFileMatchOf({ paths: found.paths, spoken: args.file });
      const [path] = matches;
      if (path === undefined) {
        return { isOk: false, reason: `No changed file matches "${args.file}".` };
      }
      if (matches.length > 1) {
        const shown = matches.slice(0, SHOWN_MATCHES).join(', ');
        return {
          isOk: false,
          reason: `${matches.length} changed files match "${args.file}": ${shown}. Say more of the path.`,
        };
      }
      env.getState().openDrawer({
        kind: 'file-diff',
        sessionId: args.session,
        payload: { source: { kind: 'worktree', worktreePath: found.worktreePath }, path },
      });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
