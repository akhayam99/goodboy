import { activeLeadOnMount, mountsOfLeadOf } from './mountGuard/activeLeadOnMount';
import { withMountsReserved } from './mountGuard/withMountsReserved';
import { CHECK_STATE } from '../../slices/notifications/errorRecovery';
import { listAutoTreesToRecover, type AutoTree, type Database } from '@goodboy/db';
import { sessionById } from '../../slices/sessions/sessionIndex';
import { isSessionGone } from './close/closeOrphanTree';
import { brandId, type AutoDelegationId, type AutoTreeId, type WorkspaceId } from '@goodboy/types';
import { registerAutoDrivePort } from '../../../features/auto/autoDrivePort';
import { registerAutoChildTurnPort } from '../../../features/auto/autoChildTurnPort';
import { registerAutoUserTurnPort } from '../../../features/auto/autoUserTurnPort';
import { startAutoLimitFold } from '../../../features/auto/startAutoLimitFold';
import { runDefaultLimitOf } from '../../slices/workflows/runLimit/runDefaultLimitOf';
import { pausingSessionCapOf } from '../../../features/budget/pausingSessionCapOf';
import { registerChecksRerunPort } from '../../../features/auto/checksRerunPort';
import { registerDelegationDecisionPort } from '../../../features/auto/delegationDecisionPort';
import { registerPublishPort } from '../../../features/auto/publishPort';
import { registerAskAnswerPort } from '../../../features/auto/askAnswerPort';
import { registerSendNowPort } from '../../../features/auto/sendNowPort';
import { registerTreeRetryPort } from '../../../features/auto/treeRetryPort';
import { registerWithdrawPort } from '../../../features/auto/withdrawPort';
import { registerTreeStopPort } from '../../../features/auto/treeStopPort';
import {
  AUTO_BRIDGE_EVENT,
  type AutoArtifactsChanged,
  type AutoBridgeBus,
} from '../../../features/auto/bridge/autoBridgeProtocol';
import { tauriAutoBridgeBus } from '../../../features/auto/bridge/tauriAutoBridgeBus';
import { isMainWindow } from '../../../features/workspace/window';
import { tauriDatabase } from '../../../shared/lib/db';
import { readLaunchId } from '../../../shared/lib/readLaunchId';
import { useAppStore } from '../../store';
import type { AutoRuntime } from './createAutoRuntime';
import { followArtifactAnnouncements } from './followArtifactAnnouncements';
import { startPoll } from '../../../shared/lib/usePoll/startPoll';
import { makeAutoRuntime } from './makeAutoRuntime';
import type { SleepParams } from './startDeliveredTurn';
import { createPushSweep, type PushSweepErrorParams } from './settledPush/createPushSweep';
import { createAskAnswerer } from './asks/createAskAnswerer';
import { registerMergeGuardPort } from '../../../features/auto/mergeGuardPort';
import { hasAnsweredAsk } from './browser/hasAnsweredAsk';
import { guardBranchPush } from './asks/mergeHold/guardBranchPush';
import { createMergeCheck } from './asks/mergeHold/createMergeCheck';
import {
  startAutoTree,
  startAutoTrees,
  type SessionCapParams,
  type SessionHereParams,
  type WorkspaceLimitParams,
} from './startAutoTrees';

const AUTO_TICK_MS = 15_000;

const LEAD_BUSY_TEXT =
  'Another Lead is running on this folder. Your message was not sent: go to the running Lead, or wait until it rests.';

const sleep = ({ ms }: SleepParams): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export type StartAutoRuntimeParams = Readonly<{
  db?: Database;
  isEnabled?: boolean;
  tickMs?: number;
  bus?: AutoBridgeBus;
  isMain?: boolean;
}>;

export const startAutoRuntime = async ({
  db = tauriDatabase,
  isEnabled = true,
  tickMs = AUTO_TICK_MS,
  bus = tauriAutoBridgeBus,
  isMain = isMainWindow(),
}: StartAutoRuntimeParams = {}): Promise<() => void> => {
  await readLaunchId();
  const getState = useAppStore.getState;
  const stopLimitFold = isMain ? startAutoLimitFold() : () => undefined;
  const holder: { runtime: AutoRuntime | null } = { runtime: null };
  const runtimeOf = (): AutoRuntime => {
    holder.runtime ??= makeAutoRuntime({
      db,
      getState,
      sleep,
      announceArtifacts: ({ sessionId }) => {
        const payload: AutoArtifactsChanged = { sessionId };
        return bus.emit({ event: AUTO_BRIDGE_EVENT.artifactsChanged, payload });
      },
    });
    return holder.runtime;
  };
  registerDelegationDecisionPort({
    port: ({ delegationId, decision, hint, tabId, site }) =>
      runtimeOf().confirm({
        delegationId: brandId<AutoDelegationId>({ value: delegationId }),
        decision,
        ...(hint === undefined ? {} : { hint }),
        ...(tabId === undefined ? {} : { tabId }),
        ...(site === undefined ? {} : { site }),
      }),
  });
  registerAskAnswerPort({ port: createAskAnswerer({ runtimeOf }) });
  registerMergeGuardPort({ port: guardBranchPush({ ctxOf: () => runtimeOf().ctx }) });
  registerTreeStopPort({
    port: async ({ treeId }) => {
      const outcome = await runtimeOf().stop(brandId<AutoTreeId>({ value: treeId }));
      if (outcome.kind === 'stopping') {
        return 'stuck';
      }
      return outcome.kind === 'idle' && outcome.reason === 'not_owner' ? 'not_owner' : 'stopped';
    },
  });
  registerTreeRetryPort({
    port: async ({ treeId }) => {
      const outcome = await runtimeOf().retry(brandId<AutoTreeId>({ value: treeId }));
      if (outcome.kind === 'refused') {
        return { kind: 'refused', message: outcome.message };
      }
      if (outcome.kind === 'idle' && outcome.reason === 'not_owner') {
        return { kind: 'refused', message: 'Another window runs this conversation. Retry there.' };
      }
      return { kind: 'retried' };
    },
  });
  registerSendNowPort({
    port: async ({ treeId, rowId }) => {
      const outcome = await runtimeOf().sendNow({
        treeId: brandId<AutoTreeId>({ value: treeId }),
        rowId,
      });
      if (outcome.kind === 'blocked') {
        return { kind: 'refused', message: outcome.reason };
      }
      if (outcome.kind === 'idle' && outcome.reason === 'not_owner') {
        return {
          kind: 'refused',
          message: 'Another window runs this conversation. Send it there.',
        };
      }
      return { kind: 'retried' };
    },
  });
  registerWithdrawPort({
    port: async ({ treeId, rowId }) => {
      const outcome = await runtimeOf().withdraw({
        treeId: brandId<AutoTreeId>({ value: treeId }),
        rowId,
      });
      if (outcome.kind === 'idle') {
        return {
          kind: 'refused',
          message:
            outcome.reason === 'not_owner'
              ? 'Another window runs this conversation. Edit it there.'
              : 'This conversation is gone.',
        };
      }
      return outcome;
    },
  });
  registerChecksRerunPort({
    port: ({ delegationId }) =>
      runtimeOf().rerunChecks(brandId<AutoDelegationId>({ value: delegationId })),
  });
  registerPublishPort({
    port: ({ act, delegationIds }) =>
      runtimeOf().publish({
        act,
        delegationIds: delegationIds.map((value) => brandId<AutoDelegationId>({ value })),
      }),
  });
  const unfollow = await followArtifactAnnouncements({
    bus,
    get: getState,
    set: useAppStore.setState,
  });
  const unregister = (): void => {
    stopLimitFold();
    unfollow();
    registerChecksRerunPort({ port: null });
    registerPublishPort({ port: null });
    registerTreeRetryPort({ port: null });
    registerSendNowPort({ port: null });
    registerWithdrawPort({ port: null });
    registerAutoUserTurnPort({ port: null });
    registerAutoChildTurnPort({ port: null });
    registerAutoDrivePort({ port: null });
    registerDelegationDecisionPort({ port: null });
    registerAskAnswerPort({ port: null });
    registerMergeGuardPort({ port: null });
    registerTreeStopPort({ port: null });
    holder.runtime = null;
  };
  if (!isEnabled) {
    return unregister;
  }
  const runtime = runtimeOf();
  const treeCaps = {
    sessionCapUsd: ({ sessionId }: SessionCapParams) =>
      pausingSessionCapOf({ budget: getState().sessionBudgets[sessionId] }),
    workspaceLimitUsd: ({ workspaceId }: WorkspaceLimitParams) =>
      Promise.resolve(
        runDefaultLimitOf({
          state: getState(),
          workspaceId: brandId<WorkspaceId>({ value: workspaceId }),
        }),
      ),
  };
  registerAutoDrivePort({ port: ({ treeId }) => runtime.drive(treeId) });
  registerAutoChildTurnPort({
    port: async ({
      agentId,
      text,
      from,
      hasFiles,
      isBusy,
      deliveryId,
      permissionOnceAllows,
      isPermissionAnswer,
    }) => {
      const outcome = await runtime.continueChild({
        childAgentId: agentId,
        text,
        from,
        hasFiles,
        isBusy,
        permissionOnceAllows,
        isPermissionAnswer,
        ...(deliveryId !== null && { deliveryId }),
      });
      if (outcome.kind === 'refused') {
        return {
          kind: 'refused',
          code: outcome.code,
          message: outcome.message,
          ...(outcome.restore === undefined ? {} : { restore: outcome.restore }),
        };
      }
      return { kind: outcome.kind };
    },
  });
  registerAutoUserTurnPort({
    port: async ({
      agentId,
      sessionId,
      workspaceId,
      text,
      images,
      permissionOnceAllows,
      deliveryId,
      focusArtifactId,
      origin,
      userText,
      ownText,
      onQueued,
    }) => {
      const mountIds = await mountsOfLeadOf({ db, sessionId, agentId });
      const turn = await withMountsReserved({
        mountIds,
        run: async () => {
          const busy = await activeLeadOnMount({ db, sessionId, agentId });
          if (busy !== null) {
            return busy;
          }
          const started = await startAutoTree({
            ctx: runtime.ctx,
            agent: { agentId, sessionId, workspaceId },
            ...treeCaps,
          });
          const said = await runtime.say({
            treeId: started.tree.id,
            text,
            ...(images !== undefined && { images }),
            ...(permissionOnceAllows !== undefined && { permissionOnceAllows }),
            ...(deliveryId !== undefined && { deliveryId }),
            ...(focusArtifactId !== undefined && { facts: { focusArtifactId } }),
            ...(origin !== undefined && { origin }),
            ...(userText !== undefined && { userText }),
            ...(ownText !== undefined && { ownText }),
          });
          return { said, treeId: started.tree.id };
        },
      });
      if ('rootAgentId' in turn) {
        void getState().reportError({
          recovery: { action: { kind: 'open-agent', sessionId, agentId: turn.rootAgentId } },
          title: 'Another Lead is working on this folder',
          error: new Error(LEAD_BUSY_TEXT),
          sessionId,
        });
        return 'busy';
      }
      const outcome = turn.said;
      if (outcome.kind !== 'queued') {
        return 'lost';
      }
      onQueued?.({
        rowId: outcome.rowId,
        ...(outcome.isRepeat === true && { isRepeat: true }),
        ...(outcome.isHeld === true && { isHeld: true }),
      });
      return 'queued';
    },
  });
  const recovered = new Set<AutoTreeId>();
  const isSessionHere = ({ sessionId }: SessionHereParams): boolean =>
    sessionById(getState().sessions, sessionId) !== undefined;
  const tickTree = async (tree: AutoTree): Promise<void> => {
    if (!isSessionHere({ sessionId: tree.sessionId })) {
      recovered.delete(tree.id);
      if (isMain && (await isSessionGone({ ctx: runtime.ctx, tree }))) {
        await runtime.recover(tree.id);
      }
      return;
    }
    if (recovered.has(tree.id)) {
      await runtime.drive(tree.id);
      return;
    }
    if (await runtime.recover(tree.id)) {
      recovered.add(tree.id);
    }
  };
  const sweepPushes = createPushSweep({
    ctx: runtime.ctx,
    onError: ({ error }: PushSweepErrorParams) => {
      void getState().reportError({
        recovery: CHECK_STATE,
        title: 'The Lead hit a problem',
        error,
      });
    },
  });
  const checkMerges = createMergeCheck({
    ctx: runtime.ctx,
    isTreeHere: ({ sessionId }) => isMain || isSessionHere({ sessionId }),
  });
  const tick = async (): Promise<void> => {
    void checkMerges().catch((error: unknown) => {
      void getState().reportError({
        recovery: CHECK_STATE,
        title: 'The Lead hit a problem',
        error,
      });
    });
    if (isMain) {
      void sweepPushes();
    }
    await startAutoTrees({ ctx: runtime.ctx, isSessionHere, ...treeCaps });
    const trees = await listAutoTreesToRecover({ db });
    await Promise.all(trees.map((tree) => tickTree(tree)));
  };
  let isTicking = false;
  const run = (): void => {
    if (isTicking) {
      return;
    }
    isTicking = true;
    void tick()
      .catch((error: unknown) => {
        void getState().reportError({
          recovery: CHECK_STATE,
          title: 'The Lead hit a problem',
          error,
        });
      })
      .finally(() => {
        isTicking = false;
      });
  };
  run();
  const stopFollowingBoard = useAppStore.subscribe((now, before) => {
    if (now.boardReady && !before.boardReady) {
      run();
    }
  });
  const stopFollowingAsks = useAppStore.subscribe((now, before) => {
    if (hasAnsweredAsk({ now: now.browserLends, before: before.browserLends })) {
      run();
    }
  });
  const stopPoll = startPoll({ run, everyMs: tickMs, gate: 'always', isImmediate: false });
  return () => {
    stopPoll();
    stopFollowingBoard();
    stopFollowingAsks();
    unregister();
  };
};
