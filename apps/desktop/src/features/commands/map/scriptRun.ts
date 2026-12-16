import { runnableOfSaved } from '../../scripts/runnableOfSaved';
import { startScriptRun } from '../../terminal/startScriptRun';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { ScriptArgs } from './scriptArgs';
import { scriptTargetOf } from './scriptTargetOf';

export const SCRIPT_RUN: AnyVoiceCommand = commandFromStoreWrite<ScriptArgs>({
  command: {
    id: 'script.run',
    area: 'terminal',
    page: 'anywhere',
    args: { session: { kind: 'session' }, script: { kind: 'script' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    verb: 'Run',
    phrases: {
      it: ['lancia i test di ledger-core', 'esegui lo script di build'],
      en: ['run the tests in ledger-core', 'run the build script'],
    },
    pre: ({ args, state }) => {
      const target = scriptTargetOf({ state, args });
      return target.isFound ? null : { reason: target.reason };
    },
    describe: ({ args, state }) => {
      const target = scriptTargetOf({ state, args });
      if (!target.isFound) {
        return 'Run a script';
      }
      const line = runnableOfSaved({ script: target.script }).invocation;
      return `Run \`${line}\` in ${target.project.name}`;
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      const target = scriptTargetOf({ state, args });
      if (!target.isFound) {
        return { isOk: false, reason: target.reason };
      }
      startScriptRun({
        state,
        sessionId: args.session,
        cwd: target.mount.worktreePath,
        script: runnableOfSaved({ script: target.script }),
        mountId: target.mount.mountId,
        projectName: target.project.name,
      });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
