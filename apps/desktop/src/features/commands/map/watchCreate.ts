import type { VoiceFocusRef, VoiceWatchRecord } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { waitsForTextOf } from '../../voice/watch/waitsForTextOf';
import { watchStateOf } from '../../voice/watch/watchStateOf';
import { WATCH_KINDS, watchKindOf, type WatchKind } from '../../voice/watch/watchKinds';
import { WATCH_LIFETIME_MS, WATCH_OPEN_LIMIT } from '../../voice/watch/watchLimits';
import type { Blocked } from '../blocked';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { canMergeWhenGreenOf } from './canMergeWhenGreenOf';
import type { WatchArgs } from './watchArgs';
import { watchTargetOf } from './watchTargetOf';
import { watchThenOf } from './watchThenOf';
import { watchTouchedKindOf } from './watchTouchedKindOf';

type TurnKeyParams = {
  readonly key: string | undefined;
};

type ReadyParams = {
  readonly args: WatchArgs;
  readonly state: AppStore;
};

type Ready =
  | {
      readonly isOk: true;
      readonly kind: WatchKind;
      readonly ref: VoiceFocusRef;
      readonly headSha: string | null;
    }
  | { readonly isOk: false; readonly reason: string };

const NO_WORKSPACE = 'Open a workspace first.';
const NOT_KNOWN = 'I can only wait for checks, an approval, a merge, a session or an agent.';
const NO_TARGET = 'Say which pull request, session or agent to watch.';
const NOT_SEEN = "I can't see that one right now.";
const ALREADY = 'That already happened, so there is nothing to wait for.';
const DUPLICATE = "I'm already watching that.";
const OFFER =
  'GitHub can merge it when the checks pass. Say "merge when green" to turn that on, no watch needed.';
const NO_TURN = 'watch';

const turnIdOf = ({ key }: TurnKeyParams): string => {
  const parts = key?.split(':') ?? [];
  return (parts[1] === 'undo' ? parts[2] : parts[1]) ?? NO_TURN;
};

const watchReadyOf = ({ args, state }: ReadyParams): Ready => {
  const kind = watchKindOf({ value: args.condition });
  if (kind === null) {
    return { isOk: false, reason: NOT_KNOWN };
  }
  const ref = watchTargetOf({ state, kind, args });
  if (ref === null) {
    return { isOk: false, reason: NO_TARGET };
  }
  const read = watchStateOf({ state, condition: { kind, ref, expectedSha: null } });
  if (read.isGone) {
    return { isOk: false, reason: NOT_SEEN };
  }
  return read.isMet
    ? { isOk: false, reason: ALREADY }
    : { isOk: true, kind, ref, headSha: read.headSha };
};

const blockedOf = ({ args, state }: ReadyParams): Blocked | null => {
  if (args.workspace === undefined) {
    return { reason: NO_WORKSPACE };
  }
  const ready = watchReadyOf({ args, state });
  if (!ready.isOk) {
    return { reason: ready.reason };
  }
  const then = watchThenOf({ kind: ready.kind, args });
  if (!then.isOk) {
    return { reason: then.reason };
  }
  const open = Object.values(state.voiceWatches).filter(
    (watch) => watch.workspaceId === args.workspace && watch.state === 'waiting',
  );
  const isKnown = open.some(
    (watch) => watch.condition.kind === ready.kind && watch.condition.ref.id === ready.ref.id,
  );
  if (isKnown) {
    return { reason: DUPLICATE };
  }
  if (open.length >= WATCH_OPEN_LIMIT) {
    return { reason: `You already have ${WATCH_OPEN_LIMIT} watches open. Stop one first.` };
  }
  const isMergeAtGreen = ready.kind === 'checksPassed' && args.then === 'merge';
  if (
    isMergeAtGreen &&
    args.pullRequest !== undefined &&
    canMergeWhenGreenOf({ state, pr: args.pullRequest })
  ) {
    return { reason: OFFER };
  }
  return null;
};

export const WATCH_CREATE: AnyVoiceCommand = commandFromStoreWrite<WatchArgs>({
  command: {
    id: 'watch.create',
    area: 'sessions',
    page: 'anywhere',
    args: {
      condition: { kind: 'choice', choices: WATCH_KINDS },
      pullRequest: { kind: 'pullRequest', isOptional: true },
      session: { kind: 'session', isOptional: true },
      agent: { kind: 'agent', isOptional: true },
      then: { kind: 'choice', isOptional: true, choices: ['merge', 'open'] },
      workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'watch.stop' },
    restoredText: 'Watch stopped',
    phrases: {
      it: ['tienila sotto controllo e dimmi quando', 'avvisami quando i check passano'],
      en: ['keep an eye on it and tell me when', 'watch the checks and tell me when they pass'],
      es: ['vigílalo y avísame cuando cambie'],
      fr: ['surveille-le et préviens-moi quand ça change'],
      de: ['behalte es im Blick und sag mir Bescheid'],
    },
    pre: ({ args, state }) => blockedOf({ args, state }),
    describe: ({ args, state }) => {
      const kind = watchKindOf({ value: args.condition });
      const ref = kind === null ? null : watchTargetOf({ state, kind, args });
      if (kind === null || ref === null) {
        return 'Watch for a change';
      }
      const waits = waitsForTextOf({ condition: { kind, ref, expectedSha: null } });
      return `Watch for ${waits.charAt(0).toLowerCase()}${waits.slice(1)}`;
    },
    run: async ({ args, env, key }) => {
      const state = env.getState();
      const blocked = blockedOf({ args, state });
      const ready = watchReadyOf({ args, state });
      if (blocked !== null || !ready.isOk || args.workspace === undefined) {
        return { isOk: false, reason: blocked?.reason ?? NO_WORKSPACE };
      }
      const then = watchThenOf({ kind: ready.kind, args });
      if (!then.isOk) {
        return { isOk: false, reason: then.reason };
      }
      const now = Date.now();
      const record: VoiceWatchRecord = {
        id: crypto.randomUUID(),
        turnId: turnIdOf({ key }),
        workspaceId: args.workspace,
        condition: { kind: ready.kind, ref: ready.ref, expectedSha: ready.headSha },
        thenStep: then.thenStep,
        state: 'waiting',
        expiresAt: new Date(now + WATCH_LIFETIME_MS).toISOString(),
        createdAt: new Date(now).toISOString(),
      };
      const saved = await state.openVoiceWatch({ record });
      if (!saved.isOk) {
        return { isOk: false, reason: saved.reason };
      }
      return {
        isOk: true,
        touched: [{ kind: watchTouchedKindOf({ refKind: ready.ref.kind }), id: ready.ref.id }],
        inverse: {
          args: {
            condition: ready.kind,
            workspace: args.workspace,
            ...(args.pullRequest === undefined ? {} : { pullRequest: args.pullRequest }),
            ...(args.session === undefined ? {} : { session: args.session }),
            ...(args.agent === undefined ? {} : { agent: args.agent }),
          },
        },
      };
    },
  },
});
