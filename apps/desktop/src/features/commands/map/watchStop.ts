import type { VoiceWatchRecord } from '@goodboy/types';
import { thenChoiceOf } from '../../voice/watch/thenChoiceOf';
import { WATCH_KINDS } from '../../voice/watch/watchKinds';
import { pullRequestRefOfId } from '../../voice/watch/pullRequestRefOfId';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { watchTouchedKindOf } from './watchTouchedKindOf';
import type { WatchStopArgs } from './watchStopArgs';
import { watchesMatchingOf } from './watchesMatchingOf';

type OneParams = {
  readonly watch: VoiceWatchRecord;
};

const NO_WORKSPACE = 'Open a workspace first.';
const NOTHING = "I'm not watching that.";

const recreateArgsOf = ({ watch }: OneParams): ResolvedArgs | null => {
  const then = thenChoiceOf({ thenStep: watch.thenStep });
  const base: ResolvedArgs = {
    condition: watch.condition.kind,
    workspace: watch.workspaceId,
    ...(then === null ? {} : { then }),
  };
  const pullRequest = pullRequestRefOfId({ id: watch.condition.ref.id });
  if (watch.condition.ref.kind === 'pullRequest') {
    return pullRequest === null ? null : { ...base, pullRequest };
  }
  if (watch.condition.ref.kind === 'agent') {
    return { ...base, agent: watch.condition.ref.id };
  }
  return { ...base, session: watch.condition.ref.id };
};

export const WATCH_STOP: AnyVoiceCommand = commandFromStoreWrite<WatchStopArgs>({
  command: {
    id: 'watch.stop',
    area: 'sessions',
    page: 'anywhere',
    args: {
      condition: { kind: 'choice', isOptional: true, choices: WATCH_KINDS },
      pullRequest: { kind: 'pullRequest', isOptional: true },
      session: { kind: 'session', isOptional: true },
      agent: { kind: 'agent', isOptional: true },
      workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'watch.create' },
    restoredText: 'Watching again',
    phrases: {
      it: ['smetti di tenerla sotto controllo', 'non aspettare più'],
      en: ['stop watching it', 'stop waiting for that'],
      es: ['deja de vigilarlo'],
      fr: ['arrête de le surveiller'],
      de: ['beobachte es nicht mehr'],
    },
    pre: ({ args, state }) => {
      if (args.workspace === undefined) {
        return { reason: NO_WORKSPACE };
      }
      return watchesMatchingOf({ state, args }).length === 0 ? { reason: NOTHING } : null;
    },
    describe: ({ args, state }) => {
      const found = watchesMatchingOf({ state, args });
      const [only] = found;
      return found.length === 1 && only !== undefined
        ? `Stop watching ${only.condition.ref.label}`
        : 'Stop watching';
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      const found = watchesMatchingOf({ state, args });
      if (args.workspace === undefined || found.length === 0) {
        return { isOk: false, reason: args.workspace === undefined ? NO_WORKSPACE : NOTHING };
      }
      const stopped: Array<VoiceWatchRecord> = [];
      for (const watch of found) {
        if (await state.moveVoiceWatchState({ id: watch.id, from: 'waiting', to: 'stopped' })) {
          stopped.push(watch);
        }
      }
      const [only] = stopped;
      if (only === undefined) {
        return { isOk: false, reason: 'The watch changed before I could stop it.' };
      }
      const inverse = stopped.length === 1 ? recreateArgsOf({ watch: only }) : null;
      return {
        isOk: true,
        touched: stopped.map((watch) => ({
          kind: watchTouchedKindOf({ refKind: watch.condition.ref.kind }),
          id: watch.condition.ref.id,
        })),
        ...(inverse === null ? {} : { inverse: { args: inverse } }),
      };
    },
  },
});
