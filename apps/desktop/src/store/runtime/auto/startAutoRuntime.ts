import { activeLeadOnMount, mountsOfLeadOf } from './mountGuard/activeLeadOnMount';
import { withMountsReserved } from './mountGuard/withMountsReserved';
import { CHECK_STATE } from '../../slices/notifications/errorRecovery';
import { listAutoTreesToRecover, type Database } from '@goodboy/db';
import { brandId, type AutoDelegationId, type AutoTreeId, type WorkspaceId } from '@goodboy/types';
import { registerAutoDrivePort } from '../../../features/auto/autoDrivePort';
import {
  currentAutoChildTurnPort,
  registerAutoChildTurnPort,
} from '../../../features/auto/autoChildTurnPort';
import {
  currentAutoUserTurnPort,
  registerAutoUserTurnPort,
} from '../../../features/auto/autoUserTurnPort';
import { startAutoLimitFold } from '../../../features/auto/startAutoLimitFold';
import { runDefaultLimitOf } from '../../slices/workflows/runLimit/runDefaultLimitOf';
import { pausingSessionCapOf } from '../../../features/budget/pausingSessionCapOf';
import {
  currentChecksRerunPort,
  registerChecksRerunPort,
} from '../../../features/auto/checksRerunPort';
import {
  currentDelegationDecisionPort,
  registerDelegationDecisionPort,
} from '../../../features/auto/delegationDecisionPort';
import { currentPublishPort, registerPublishPort } from '../../../features/auto/publishPort';
import {
  currentAskAnswerPort,
  registerAskAnswerPort,
  type AskAnswerParams,
} from '../../../features/auto/askAnswerPort';
import { currentSendNowPort, registerSendNowPort } from '../../../features/auto/sendNowPort';
import { currentTreeRetryPort, registerTreeRetryPort } from '../../../features/auto/treeRetryPort';
import { currentWithdrawPort, registerWithdrawPort } from '../../../features/auto/withdrawPort';
import { currentTreeStopPort, registerTreeStopPort } from '../../../features/auto/treeStopPort';
import {
  AUTO_BRIDGE_EVENT,
  type AutoArtifactsChanged,
  type AutoBridgeBus,
  type AutoBridgePorts,
} from '../../../features/auto/bridge/autoBridgeProtocol';
import { createAutoBridgeClient } from '../../../features/auto/bridge/createAutoBridgeClient';
import { serveAutoBridge } from '../../../features/auto/bridge/serveAutoBridge';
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
import {
  startAutoTree,
  startAutoTrees,
  type SessionCapParams,
  type WorkspaceLimitParams,
} from './startAutoTrees';

const AUTO_TICK_MS = 15_000;

const LEAD_BUSY_TEXT =
  'Another Lead is running on this folder. Your message was not sent: go to the running Lead, or wait until it rests.';

const NO_RUNTIME = "The Lead isn't running in the main window.";

type PortParams<Port> = {
  readonly port: Port | null;
};

const requirePort = <Port>({ port }: PortParams<Port>): Port => {
  if (port === null) {
    throw new Error(NO_RUNTIME);
  }
  return port;
};

const REGISTERED_PORTS: AutoBridgePorts = {
  stop: (params) => requirePort({ port: currentTreeStopPort() })(params),
  retry: (params) => requirePort({ port: currentTreeRetryPort() })(params),
  sendNow: ({ treeId, rowId }) => requirePort({ port: currentSendNowPort() })({ treeId, rowId }),
  withdraw: ({ treeId, rowId }) => requirePort({ port: currentWithdrawPort() })({ treeId, rowId }),
  userTurn: (params) => requirePort({ port: currentAutoUserTurnPort() })(params),
  childTurn: ({
    agentId,
    sessionId,
    text,
    from,
    hasFiles,
    isBusy,
    deliveryId,
    permissionOnceAllows,
    isPermissionAnswer,
  }) =>
    requirePort({ port: currentAutoChildTurnPort() })({
      agentId,
      sessionId,
      text,
      from,
      hasFiles,
      isBusy,
      deliveryId,
      permissionOnceAllows,
      isPermissionAnswer,
    }),
  decision: (params) => requirePort({ port: currentDelegationDecisionPort() })(params),
  answerAsk: ({ askId, answer }: AskAnswerParams) =>
    requirePort({ port: currentAskAnswerPort() })({ askId, answer }),
  rerunChecks: (params) => requirePort({ port: currentChecksRerunPort() })(params),
  publish: (params) => requirePort({ port: currentPublishPort() })(params),
};

type ForwardParams = {
  readonly bus: AutoBridgeBus;
};

const forwardToMain = async ({ bus }: ForwardParams): Promise<() => void> => {
  const client = await createAutoBridgeClient({ bus, newId: () => crypto.randomUUID() });
  registerTreeStopPort({ port: client.ports.stop });
  registerTreeRetryPort({ port: client.ports.retry });
  registerSendNowPort({ port: client.ports.sendNow });
  registerWithdrawPort({ port: client.ports.withdraw });
  registerChecksRerunPort({ port: client.ports.rerunChecks });
  registerPublishPort({ port: client.ports.publish });
  registerDelegationDecisionPort({ port: client.ports.decision });
  registerAskAnswerPort({ port: client.ports.answerAsk });
  registerAutoUserTurnPort({ port: client.ports.userTurn });
  registerAutoChildTurnPort({ port: client.ports.childTurn });
  const unfollow = await followArtifactAnnouncements({
    bus,
    get: useAppStore.getState,
    set: useAppStore.setState,
  });
  return () => {
    unfollow();
    client.close();
    registerTreeStopPort({ port: null });
    registerTreeRetryPort({ port: null });
    registerSendNowPort({ port: null });
    registerWithdrawPort({ port: null });
    registerChecksRerunPort({ port: null });
    registerPublishPort({ port: null });
    registerDelegationDecisionPort({ port: null });
    registerAskAnswerPort({ port: null });
    registerAutoUserTurnPort({ port: null });
    registerAutoChildTurnPort({ port: null });
  };
};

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
  if (!isMain) {
    return forwardToMain({ bus });
  }
  const getState = useAppStore.getState;
  const stopLimitFold = startAutoLimitFold();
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
  const unserve = await serveAutoBridge({
    bus,
    ports: REGISTERED_PORTS,
    onError: (error) => {
      void getState().reportError({
        recovery: CHECK_STATE,
        title: "The Lead couldn't answer another window",
        error,
      });
    },
  });
  const unfollow = await followArtifactAnnouncements({
    bus,
    get: getState,
    set: useAppStore.setState,
  });
  const unregister = (): void => {
    stopLimitFold();
    unserve();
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
          return runtime.say({
            treeId: started.tree.id,
            text,
            ...(images !== undefined && { images }),
            ...(permissionOnceAllows !== undefined && { permissionOnceAllows }),
            ...(deliveryId !== undefined && { deliveryId }),
            ...(focusArtifactId !== undefined && { facts: { focusArtifactId } }),
            ...(origin !== undefined && { origin }),
            ...(userText !== undefined && { userText }),
          });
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
      const outcome = turn;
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
  const recovered = new Set<string>();
  const tickTree = async (treeId: AutoTreeId): Promise<void> => {
    if (recovered.has(treeId)) {
      await runtime.drive(treeId);
      return;
    }
    if (await runtime.recover(treeId)) {
      recovered.add(treeId);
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
  const tick = async (): Promise<void> => {
    void sweepPushes();
    await startAutoTrees({ ctx: runtime.ctx, ...treeCaps });
    const trees = await listAutoTreesToRecover({ db });
    await Promise.all(trees.map((tree) => tickTree(tree.id)));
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
  const stopPoll = startPoll({ run, everyMs: tickMs, gate: 'always', isImmediate: false });
  return () => {
    stopPoll();
    unregister();
  };
};
