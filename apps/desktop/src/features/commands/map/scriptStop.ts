import { stopScriptRun } from '../../scripts/stopScriptRun';
import { stopTerminalRun } from '../../terminal/stopTerminalRun';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { ScriptArgs } from './scriptArgs';
import { scriptTargetOf } from './scriptTargetOf';

type LiveParams = {
  readonly state: AppStore;
  readonly args: ScriptArgs;
};

type LiveRun =
  | { readonly kind: 'terminal'; readonly terminalId: string }
  | { readonly kind: 'background' }
  | { readonly kind: 'none' };

const LIVE_PHASES: ReadonlySet<string> = new Set(['waiting', 'opened', 'quiet']);
const NOT_RUNNING = "That script isn't running.";

const liveRunOf = ({ state, args }: LiveParams): LiveRun => {
  const target = scriptTargetOf({ state, args });
  if (!target.isFound) {
    return { kind: 'none' };
  }
  const terminal = Object.entries(state.terminalRuns).find(
    ([, run]) =>
      run.sessionId === args.session &&
      run.scriptName === target.script.name &&
      run.projectName === target.project.name &&
      LIVE_PHASES.has(run.phase),
  );
  if (terminal !== undefined) {
    return { kind: 'terminal', terminalId: terminal[0] };
  }
  return state.scriptRuns[args.session]?.[args.script]?.status === 'pending'
    ? { kind: 'background' }
    : { kind: 'none' };
};

export const SCRIPT_STOP: AnyVoiceCommand = commandFromStoreWrite<ScriptArgs>({
  command: {
    id: 'script.stop',
    area: 'terminal',
    page: 'anywhere',
    args: { session: { kind: 'session' }, script: { kind: 'script' } },
    effect: 'write',
    risk: 'act',
    undo: { inverse: 'script.run' },
    restoredText: 'Script running again',
    verb: 'Stop',
    phrases: {
      it: ['ferma i test', 'stoppa lo script di build'],
      en: ['stop the tests', 'stop the build script'],
    },
    pre: ({ args, state }) => {
      const target = scriptTargetOf({ state, args });
      if (!target.isFound) {
        return { reason: target.reason };
      }
      return liveRunOf({ state, args }).kind === 'none' ? { reason: NOT_RUNNING } : null;
    },
    describe: ({ args, state }) => {
      const target = scriptTargetOf({ state, args });
      return target.isFound
        ? `Stop ${target.script.name} in ${target.project.name}`
        : 'Stop a script';
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      const live = liveRunOf({ state, args });
      if (live.kind === 'terminal') {
        await stopTerminalRun({ terminalId: live.terminalId });
        return {
          isOk: true,
          touched: [{ kind: 'session', id: args.session }],
          inverse: { args: { session: args.session, script: args.script } },
        };
      }
      if (live.kind === 'background') {
        const isStopped = await stopScriptRun({ sessionId: args.session, scriptKey: args.script });
        return isStopped
          ? {
              isOk: true,
              touched: [{ kind: 'session', id: args.session }],
              inverse: { args: { session: args.session, script: args.script } },
            }
          : { isOk: false, reason: "Couldn't stop the script." };
      }
      return { isOk: false, reason: NOT_RUNNING };
    },
  },
});
