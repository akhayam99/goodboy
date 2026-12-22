import type { ProjectId, SessionId } from '@goodboy/types';
import { runnableOfSaved } from '../../scripts/runnableOfSaved';
import { openSessionTerminal } from '../../terminal/openSessionTerminal';
import { startScriptRun } from '../../terminal/startScriptRun';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';
import { terminalRunLineOf } from './terminalRunLineOf';
import { terminalRunTargetOf } from './terminalRunTargetOf';

type Args = {
  readonly session: SessionId;
  readonly project?: ProjectId;
  readonly command: string;
};

export const TERMINAL_RUN: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'terminal.run',
    area: 'terminal',
    page: 'anywhere',
    args: {
      session: { kind: 'session', isScreenDefault: true },
      project: { kind: 'project', isOptional: true },
      command: { kind: 'text' },
    },
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Run',
    phrases: {
      it: ['lancia pnpm test con filtro retry in payments-api', 'esegui nel terminale'],
      en: ['run cargo test in ledger-core', 'run this in the terminal'],
    },
    pre: ({ args, state }) => {
      const target = terminalRunTargetOf({ state, args });
      return target.isFound ? null : { reason: target.reason };
    },
    seen: ({ args, state }): ResolvedArgs => {
      const target = terminalRunTargetOf({ state, args });
      return target.isFound
        ? {
            mount: target.mount.mountId,
            folder: target.folder,
            line: terminalRunLineOf({ target }),
          }
        : {};
    },
    describe: ({ args, state }) => {
      const target = terminalRunTargetOf({ state, args });
      if (!target.isFound) {
        return 'Run a command in the terminal';
      }
      return `Run \`${terminalRunLineOf({ target })}\` in ${target.projectName} (${target.folder}). It can't be undone.`;
    },
    run: async ({ args, env, seen }) => {
      const state = env.getState();
      const target = terminalRunTargetOf({ state, args });
      if (!target.isFound) {
        return { isOk: false, reason: target.reason };
      }
      if (
        seenTextOf({ seen, name: 'mount' }) !== target.mount.mountId ||
        seenTextOf({ seen, name: 'folder' }) !== target.folder ||
        seenTextOf({ seen, name: 'line' }) !== terminalRunLineOf({ target })
      ) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      if (target.saved !== null) {
        startScriptRun({
          state,
          sessionId: args.session,
          cwd: target.folder,
          script: runnableOfSaved({ script: target.saved }),
          mountId: target.mount.mountId,
          projectName: target.projectName,
        });
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      }
      openSessionTerminal({
        state,
        sessionId: args.session,
        cwd: target.folder,
        prefill: `${target.line}\r`,
        isFresh: true,
      });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
