import { MOUNT_KIND } from '../../actions/kinds/mount';
import { bindTarget } from '../../actions/registry';
import { sessionPlace } from '../../../store/slices/navigation/place';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { freshMountTargetOf } from './freshMountTargetOf';
import { mountLabelOf } from './mountLabelOf';
import { mountStatusPrintOf } from './mountStatusPrintOf';
import { mountTargetOf } from './mountTargetOf';
import { seenTextOf } from './seenTextOf';
import { warmMountHosts } from './warmMountHosts';
import { warmMountStatuses } from './warmMountStatuses';

type MountArg = {
  readonly mount: string;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly undo?: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly restoredText?: string;
  readonly unchanged?: string;
  readonly shouldOpenSession?: boolean;
};

const GONE = 'That branch is no longer in the session.';

const STATUS_SEEN = 'status';

export const mountActionCommand = ({
  actionId,
  verb,
  effect,
  risk,
  undo = 'none',
  phrases,
  restoredText,
  unchanged,
  shouldOpenSession = false,
}: Params): AnyVoiceCommand => {
  const base = commandFromAction<MountArg>({
    actions: MOUNT_KIND.actions,
    actionId,
    area: 'branches',
    page: 'anywhere',
    args: { mount: { kind: 'mount', isScreenDefault: true } },
    effect,
    ...(risk === undefined ? {} : { risk }),
    undo,
    phrases,
    target: ({ args, state }) => mountTargetOf({ state, mountId: args.mount }),
    describe: ({ args, state }) => `${verb} ${mountLabelOf({ state, mountId: args.mount })}`,
    touched: () => [],
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(unchanged === undefined ? {} : { unchanged }),
  });
  const isGuarded = risk === 'confirm';
  return {
    ...base,
    prepare: async ({ env }) => {
      await Promise.all([warmMountStatuses({ env }), warmMountHosts({ env })]);
    },
    ...(isGuarded
      ? {
          seen: ({ args, state }) => {
            const mountId = args['mount'];
            const status =
              typeof mountId === 'string'
                ? (mountTargetOf({ state, mountId })?.status ?? null)
                : null;
            return { [STATUS_SEEN]: mountStatusPrintOf({ status }) };
          },
        }
      : {}),
    run: async ({ args, env, seen }) => {
      const mountId = args['mount'];
      if (typeof mountId !== 'string') {
        return { isOk: false, reason: GONE };
      }
      const target = await freshMountTargetOf({ state: env.getState(), mountId });
      const bound = target === null ? null : bindTarget({ state: env.getState(), target });
      if (bound === null || target === null) {
        return { isOk: false, reason: GONE };
      }
      const label = mountLabelOf({ state: env.getState(), mountId });
      const changed = `${label} changed since you asked. Nothing was done.`;
      if (
        isGuarded &&
        seenTextOf({ seen, name: STATUS_SEEN }) !== mountStatusPrintOf({ status: target.status })
      ) {
        return { isOk: false, reason: changed };
      }
      const resolved = bound
        .resolve({ isForRun: true })
        .find((candidate) => candidate.id === actionId);
      if (resolved === undefined) {
        return { isOk: false, reason: changed };
      }
      if (resolved.blockedReason !== null) {
        return { isOk: false, reason: resolved.blockedReason };
      }
      if (shouldOpenSession) {
        env.getState().navigate({ to: sessionPlace({ sessionId: target.sessionId }) });
      }
      try {
        const outcome = await bound.run({ actionId, env, choice: null });
        return outcome === 'done'
          ? { isOk: true, touched: [] }
          : { isOk: false, reason: unchanged ?? 'Nothing changed.' };
      } catch (error) {
        return {
          isOk: false,
          reason: error instanceof Error ? error.message : `${label} stayed as it was.`,
        };
      }
    },
  };
};
