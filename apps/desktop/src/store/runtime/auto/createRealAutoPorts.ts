import { deniedCallsOf } from './asks/deniedCallsOf';
import { readRunAsks } from './asks/readRunAsks';
import { refreshClosedAsks } from './asks/refreshClosedAsks';
import { retireOpenAsks } from './asks/retireOpenAsks';
import {
  isUsableMount,
  pathsOfPatch,
  projectIdOfPlace,
  type PickableMount,
} from '@goodboy/core/auto';
import { readRunCostUsd, readRunLedgerOutcome, type Database } from '@goodboy/db';
import {
  brandId,
  type GitDistance,
  type IsoDateTime,
  type MountId,
  type ProviderRunId,
  type SessionMountView,
  type SessionId,
} from '@goodboy/types';
import type { DeliveryRun } from '../../../features/chat/turn';
import {
  acquireWorktreeWriter,
  cancelWorktreeWriter,
  releaseWorktreeWriter,
  type WorktreeSnapshot,
} from '../../../features/worktree/worktree';
import { worktreeLeadEditApply } from '../../../features/worktree/worktreeLeadEditApply';
import { isOffered } from '../../../shared/platform/isOffered';
import type { AppStore } from '../../store';
import { selectMountBaseBranch } from '../../slices/project-mounts/selectors';
import type { CancelOutcome } from '../../slices/turn/cancelTurnConfirmed';
import type { SendTurnInput, SendTurnResult } from '../../slices/turn/types';
import { waitTurnSettledFor } from '../../slices/turn/turnSettled';
import { makeEnsureChildAgent, type RefreshAgentsParams } from './makeEnsureChildAgent';
import type {
  AutoPorts,
  CancelRunParams,
  ChildStartOutcome,
  LookupDeliveryRunParams,
  ReadMountSnapshotParams,
  StartChildTurnParams,
} from './ports';
import { listAutoChecks } from './listAutoChecks';
import { applyLeadEditPortOf } from './edit/applyLeadEditPortOf';
import { attachAutoMount } from './mount/attachAutoMount';
import { forkAutoBranch } from './mount/forkAutoBranch';
import { mountAutoProject } from './mount/mountAutoProject';
import { readMountSetupFact } from '../../slices/project-mounts/prepareNewWorktree/readMountSetupFact';
import { isPlaceMount } from './mount/isPlaceMount';
import { waitForAutoMount } from './mount/waitForAutoMount';
import { mountAutoTaskFolders } from './mountAutoTaskFolders';
import { readTaskPlaces } from './mount/readTaskPlaces';
import { folderPlacesOf } from '../../slices/project-mounts/folderPlaces/folderPlacesOf';
import { askRootsOf } from './asks/askRootsOf';
import {
  makeBranchFactsReaders,
  type MakeBranchFactsReadersParams,
} from './makeBranchFactsReaders';
import { readBranchFactsOf } from './branchFacts/readBranchFactsOf';
import { createBrowserStartPorts } from './browser/createBrowserStartPorts';
import { resolveChildRouting } from './childRouting/resolveChildRouting';
import { runAutoCheckScript } from './runAutoCheckScript';
import { createHistoryBackup } from '../../../features/history/historyEngine';
import { performHostAction } from './hostActions/performHostAction';
import { editLivePullRequest } from './livePullRequest/editLivePullRequest';
import { liveHostOf } from './livePullRequest/liveHostOf';
import { publishScribePullRequest } from './publishScribePullRequest';
import { readKnownPullRequest } from './branchFacts/readKnownPullRequest';
import { readPullRequestEnded } from './branchFacts/readPullRequestEnded';
import { runAutoMergeRefusalOf } from '../reach/runAutoMergeRefusalOf';
import { runAutoMergePorts } from '../reach/runAutoMergePorts';
import { turnOnRunAutoMerge } from '../reach/turnOnRunAutoMerge';
import { pushAutoBranch } from './pushAutoBranch';
import { restoreAutoBackup } from './restoreAutoBackup';
import { diskBranchOf } from './mount/diskBranchOf';
import { baseBranchReaderOf, type DefaultBranchReader } from './launchGuard/baseBranchReaderOf';
import { readHostChanges, type HostChangeReaders } from './launchGuard/readHostChanges';
import { readOwnPatch } from './launchGuard/readOwnPatch';
import { readReviewPatch } from './launchGuard/readReviewPatch';
import { readRemoteHead, type BranchOfParams, type RemoteHeadReaders } from './readRemoteHead';
import { makeStartAutoTurn } from './startAutoTurn';
import { readRunChanges } from './finish/readRunChanges';
import { readSessionChanges } from './finish/readSessionChanges';
import {
  startDeliveredTurn,
  type CancelStartParams,
  type ReadRunCostParams,
  type SleepParams,
} from './startDeliveredTurn';

const CHILD_TURN_ACCEPT_TIMEOUT_MS = 31 * 60 * 1000;
const CHILD_TURN_CLOSE_WAIT_MS = 30_000;

export type RealAutoPortsDeps = Readonly<{
  db: Database;
  getState: () => AppStore;
  sendTurn: (input: SendTurnInput) => Promise<SendTurnResult>;
  cancelTurnConfirmed: (params: {
    readonly sessionId: SessionId;
    readonly agentId: CancelRunParams['agentId'];
    readonly reason: 'user' | 'auto';
  }) => Promise<CancelOutcome>;
  loadSessionMounts: (params: {
    readonly sessionId: SessionId;
  }) => Promise<ReadonlyArray<SessionMountView>>;
  refreshAgents: (params: RefreshAgentsParams) => Promise<void>;
  noteAgentMoved: AutoPorts['noteAgentMoved'];
  refreshSessionArtifacts: AutoPorts['refreshSessionArtifacts'];
  lookupDeliveryRun: (params: LookupDeliveryRunParams) => Promise<DeliveryRun | null>;
  worktreeSnapshot: (params: ReadMountSnapshotParams) => Promise<WorktreeSnapshot>;
  worktreeDiffRange: HostChangeReaders['diffRange'];
  worktreeDiffFromMergeBase: HostChangeReaders['diffFromMergeBase'];
  worktreeCommitRange: MakeBranchFactsReadersParams['commitRange'];
  repoDefaultBaseBranch: DefaultBranchReader;
  worktreeStatus: (params: StatusParams) => Promise<
    Readonly<{
      upstreamDistance?: GitDistance;
      mainDistance?: GitDistance;
    }>
  >;
  worktreeBranch: (params: BranchOfParams) => Promise<string | null>;
  worktreeRemoteHead: RemoteHeadReaders['remoteHeadOf'];
  listLiveRunIds: () => Promise<ReadonlySet<string>>;
  isPlanApprovalRequired: () => boolean;
  sleep: (params: SleepParams) => Promise<void>;
  nowMs: () => number;
  newId: () => string;
}>;

type StatusParams = BranchOfParams & {
  readonly baseBranch?: string | null;
};

type PickableOfParams = {
  readonly view: SessionMountView;
  readonly diskBranch: string | null;
  readonly setupFact: string | null;
};

const pickableOf = ({ view, diskBranch, setupFact }: PickableOfParams): PickableMount => ({
  setupFact,
  id: view.id,
  mountName: view.mountName,
  branch: diskBranch ?? view.branch,
  projectId: view.projectId,
  worktreePath: view.worktreePath,
  revision: view.revision,
  isAttached: view.isAttached,
  diskState: view.diskState,
});

export const createRealAutoPorts = (deps: RealAutoPortsDeps): AutoPorts => {
  const baseBranchOf = baseBranchReaderOf({
    getState: deps.getState,
    defaultBranchOf: deps.repoDefaultBaseBranch,
  });
  const deliveredDeps = {
    sendTurn: deps.sendTurn,
    lookupDeliveryRun: deps.lookupDeliveryRun,
    readRunCostUsd: ({ runId }: ReadRunCostParams) => readRunCostUsd({ db: deps.db, runId }),
    sleep: deps.sleep,
    nowMs: deps.nowMs,
  };
  const cancelStart = async ({ sessionId, agentId }: CancelStartParams): Promise<boolean> => {
    if (deps.getState().cancelWriterWait({ agentId })) {
      return true;
    }
    await deps.cancelTurnConfirmed({ sessionId, agentId, reason: 'auto' });
    return false;
  };
  const startChildTurn = async (params: StartChildTurnParams): Promise<ChildStartOutcome> => {
    await waitTurnSettledFor({ agentId: params.childAgentId, ms: CHILD_TURN_CLOSE_WAIT_MS });
    if (!(await params.isStillLive())) {
      return { kind: 'refused', reason: 'kickoff_failed', message: 'The work was stopped.' };
    }
    const projectId = projectIdOfPlace({ placeId: params.mountTarget.mountId });
    const outcome = await startDeliveredTurn({
      deps: { ...deliveredDeps, cancelStart },
      input: {
        sessionId: params.sessionId,
        agentId: params.childAgentId,
        content: params.text,
        ...(params.images !== undefined &&
          params.images.length > 0 && { storedAttachments: params.images }),
        origin: 'delegation',
        confinedRole: params.role,
        ...(params.permissionOnceAllows !== undefined && {
          permissionOnceAllows: params.permissionOnceAllows,
        }),
        ...(params.routedModel !== undefined && {
          override: {
            providerId: params.routedModel.provider,
            model: params.routedModel.model,
            explicit: true,
          },
        }),
        ...(projectId === null
          ? {
              mountTarget: {
                mountId: brandId<MountId>({ value: params.mountTarget.mountId }),
                mountRevision: params.mountTarget.mountRevision,
                worktreePath: params.mountTarget.worktreePath,
              },
            }
          : { folderTarget: { projectId, path: params.mountTarget.worktreePath } }),
        captureMode: params.captureMode,
        ...(params.briefVersion !== undefined && { briefVersion: params.briefVersion }),
      },
      runId: brandId<ProviderRunId>({ value: params.runId }),
      deliveryId: String(params.attemptId),
      acceptTimeoutMs: CHILD_TURN_ACCEPT_TIMEOUT_MS,
      onEnded: (ended) => {
        params.onEnded({
          treeId: params.treeId,
          generation: params.generation,
          delegationId: params.delegationId,
          attemptId: params.attemptId,
          runId: params.runId,
          earlierRunIds: ended.earlierRunIds,
          childAgentId: params.childAgentId,
          sessionId: params.sessionId,
          assistantText: ended.assistantText,
          exit: ended.exit,
          ...(ended.failure !== null && { failure: ended.failure }),
          ...(ended.providerFailure !== null && { providerFailure: ended.providerFailure }),
          costUsd: ended.costUsd,
          filesTouched: ended.filesTouched,
          durationMs: ended.durationMs,
        });
      },
    });
    if (outcome.kind === 'refused') {
      return {
        kind: 'refused',
        reason: outcome.isLeaseDenied ? 'lease_busy' : 'kickoff_failed',
        message: outcome.message,
      };
    }
    return outcome;
  };
  return {
    newId: deps.newId,
    canWorkInBrowser: () => isOffered({ thing: 'agentsInBrowser' }),
    readLentTab: ({ sessionId, site }) => {
      const lend = Object.values(deps.getState().browserLends[sessionId] ?? {}).find(
        (entry) => entry.canAct && entry.origin === site,
      );
      return lend === undefined
        ? null
        : { tabId: lend.tabId, lastActAt: lend.lastAct?.at ?? null, isCovered: lend.isCovered };
    },
    ...createBrowserStartPorts({ getState: deps.getState }),
    reportProviderFailure: ({ provider, failure }) => {
      deps.getState().markProviderFailure({ providerId: provider, failure });
    },
    readProviderAvailability: ({ provider }) =>
      deps.getState().providerAvailability[provider]?.state ?? 'unknown',
    noteAgentMoved: deps.noteAgentMoved,
    askToSignIn: ({ sessionId, provider, title, body }) => {
      void deps.getState().emitNotification({
        kind: 'error',
        severity: 'warning',
        title,
        body,
        sessionId,
        coalesceKey: `provider-signin:${provider}`,
        isOnce: true,
      });
    },
    refreshSessionArtifacts: deps.refreshSessionArtifacts,
    retireAsks: ({ ...params }) => {
      const closed = retireOpenAsks({ state: deps.getState(), nowMs: deps.nowMs(), params });
      if (closed.length > 0) {
        const { sessionId, agentId } = params;
        refreshClosedAsks({ getState: deps.getState, sessionId, agentId });
      }
      return closed;
    },
    readRunAsks: ({ sessionId, agentId, runId, job }) =>
      readRunAsks({
        db: deps.db,
        agentId,
        runId,
        ...(job != null && {
          answerable: {
            job,
            mountRoots: askRootsOf({ state: deps.getState(), sessionId }),
          },
        }),
      }),
    noteApproval: ({ sessionId, agentId, runId, message }) => {
      deps.getState().appendTurnEvent(agentId, sessionId, {
        kind: 'decision_note',
        runId: brandId<ProviderRunId>({ value: runId }),
        message,
        at: brandId<IsoDateTime>({ value: new Date(deps.nowMs()).toISOString() }),
      });
    },
    applyLeadEdit: applyLeadEditPortOf({
      readMount: async ({ sessionId, mountId }) => {
        const view = (await deps.loadSessionMounts({ sessionId })).find(
          (candidate) => candidate.id === mountId,
        );
        if (view === undefined) {
          return null;
        }
        return {
          revision: view.revision,
          worktreePath: view.worktreePath,
          branch: view.branch,
          baseBranch:
            view.worktreePath === null
              ? null
              : selectMountBaseBranch({
                  state: deps.getState(),
                  sessionId,
                  path: view.worktreePath,
                }),
        };
      },
      acquireWriter: acquireWorktreeWriter,
      cancelWriter: cancelWorktreeWriter,
      releaseWriter: releaseWorktreeWriter,
      apply: worktreeLeadEditApply,
    }),
    noteLeadEdit: ({ sessionId, agentId, runId, mountId, worktreePath, summary, applied }) => {
      deps.getState().appendTurnEvent(agentId, sessionId, {
        kind: 'lead_edit',
        runId: brandId<ProviderRunId>({ value: runId }),
        state: 'applied',
        sha: applied.sha,
        parentSha: applied.parentSha,
        mountId,
        worktreePath,
        branch: applied.branch,
        summary,
        files: applied.files,
        at: brandId<IsoDateTime>({ value: new Date(deps.nowMs()).toISOString() }),
      });
    },
    loadMounts: async ({ sessionId }) => {
      const views = await deps.loadSessionMounts({ sessionId });
      const [mounts, places] = await Promise.all([
        Promise.all(
          views.map(async (view) =>
            pickableOf({
              view,
              diskBranch: await diskBranchOf({ view, readBranch: deps.worktreeBranch }),
              setupFact: await readMountSetupFact({ get: deps.getState, mountId: view.id }),
            }),
          ),
        ),
        folderPlacesOf({ state: deps.getState(), sessionId }),
      ]);
      return [...mounts, ...places];
    },
    readDeniedCalls: ({ agentId, runId }) =>
      deniedCallsOf({ events: deps.getState().transcripts[agentId] ?? [], runId }),
    readBranchLines: async ({ sessionId, mounts }) =>
      (await import('./mount/branchLinesOf')).branchLinesOf({
        mounts: mounts.filter((mount) => isUsableMount({ mount }) && !isPlaceMount({ mount })),
        readStatus: async ({ worktreePath }) =>
          deps.worktreeStatus({
            worktreePath,
            baseBranch: await baseBranchOf({ sessionId, worktreePath }),
          }),
      }),
    readRunChanges: ({ sessionId, placeId, runIds }) =>
      readRunChanges({ get: deps.getState, sessionId, placeId, runIds }),
    readSessionChanges: ({ sessionId, placeId }) =>
      readSessionChanges({ get: deps.getState, sessionId, placeId }),
    readTaskPlaces: ({ sessionId, text }) =>
      readTaskPlaces({ get: deps.getState, sessionId, text }),
    mountTaskFolders: (params) => mountAutoTaskFolders({ get: deps.getState, params }),
    attachMount: ({ sessionId, mountId }) =>
      attachAutoMount({ get: deps.getState, params: { sessionId, mountId } }),
    mountProject: ({ sessionId, name, branch, reason, mode }) =>
      mountAutoProject({
        get: deps.getState,
        params: { sessionId, name, branch, reason, mode },
      }),
    forkBranch: ({ sessionId, projectId, branch, isNameExact = false }) =>
      forkAutoBranch({
        get: deps.getState,
        params: { sessionId, projectId, branch, isNameExact },
      }),
    waitForMount: ({ mountId }) => waitForAutoMount({ get: deps.getState, params: { mountId } }),
    resolveRouting: async (request) => {
      await deps.getState().ensureFreshAvailability();
      return resolveChildRouting({ state: deps.getState(), request, nowMs: deps.nowMs() });
    },
    isPlanApprovalRequired: deps.isPlanApprovalRequired,
    startAutoTurn: makeStartAutoTurn({
      ...deliveredDeps,
      loadAgentPicks: ({ sessionId }) => deps.getState().loadPhaseRunsForSession(sessionId),
      loadMounts: async ({ sessionId }) => {
        if (deps.getState().sessionMounts[sessionId] !== undefined) {
          return;
        }
        await deps.loadSessionMounts({ sessionId });
      },
    }),
    lookupDeliveryRun: deps.lookupDeliveryRun,
    ensureChildAgent: makeEnsureChildAgent({ db: deps.db, refreshAgents: deps.refreshAgents }),
    startChildTurn,
    readMountSnapshot: ({ worktreePath }) => deps.worktreeSnapshot({ worktreePath }),
    readCommittedFiles: async (params) =>
      pathsOfPatch({ patch: await deps.worktreeDiffRange(params) }),
    readCommittedPatch: deps.worktreeDiffRange,
    readHostChanges: readHostChanges({
      readers: {
        baseBranchOf,
        remoteHeadOf: deps.worktreeRemoteHead,
        diffRange: deps.worktreeDiffRange,
        diffFromMergeBase: deps.worktreeDiffFromMergeBase,
      },
    }),
    isAncestor: async ({ worktreePath, sha, head }) =>
      (await deps.worktreeCommitRange({ worktreePath, base: head, head: sha })).length === 0,
    readCommitRange: deps.worktreeCommitRange,
    readOwnPatch: readOwnPatch({
      readers: { baseBranchOf, diffFromMergeBase: deps.worktreeDiffFromMergeBase },
    }),
    readReviewPatch: readReviewPatch({
      readers: { baseBranchOf, diffFromMergeBase: deps.worktreeDiffFromMergeBase },
    }),
    readRemoteHead: (params) =>
      readRemoteHead({
        readers: {
          branchOf: deps.worktreeBranch,
          remoteHeadOf: deps.worktreeRemoteHead,
        },
        params,
      }),
    readBranchFacts: (params) =>
      readBranchFactsOf({
        readers: makeBranchFactsReaders({
          getState: deps.getState,
          baseBranchOf,
          commitRange: deps.worktreeCommitRange,
        }),
        params,
      }),
    readKnownPullRequest: ({ sessionId, mountId, branch }) =>
      readKnownPullRequest({
        db: deps.db,
        getState: deps.getState,
        params: { sessionId, mountId, branch },
      }),
    readPullRequestEnded: ({ sessionId, mountId, branch }) =>
      readPullRequestEnded({
        db: deps.db,
        getState: deps.getState,
        params: { sessionId, mountId, branch },
      }),
    listChecks: (params) => listAutoChecks({ getState: deps.getState, params }),
    runCheck: (params) => runAutoCheckScript({ getState: deps.getState, params }),
    cancelRun: async ({ sessionId, agentId, by = 'you' }) => {
      const reason = by === 'auto' ? 'auto' : 'user';
      const cancelled = await deps.cancelTurnConfirmed({ sessionId, agentId, reason });
      return { outcome: cancelled.outcome };
    },
    queueChildMessage: async ({ sessionId, agentId, messageId, text }) => {
      const state = deps.getState();
      const isSaved = await state.enqueueAgentMessage({
        turn: { id: messageId, agentId, content: text, attachments: [], override: undefined },
      });
      void deps.getState().drainAgentQueue({ sessionId, agentId });
      return isSaved;
    },
    isRunLive: async ({ runId }) => (await deps.listLiveRunIds()).has(runId),
    readRunOutcome: ({ runId, agentId }) => readRunLedgerOutcome({ db: deps.db, runId, agentId }),
    publishScribePullRequest: (params) =>
      params.sha === null
        ? editLivePullRequest({
            host: liveHostOf({
              getState: deps.getState,
              sessionId: params.sessionId,
              mountId: params.mountId,
            }),
            params,
          })
        : publishScribePullRequest({
            getState: deps.getState,
            params: { ...params, sha: params.sha },
          }),
    performHostAction: ({ sessionId, mountId, action, key, isConfirmed }) =>
      performHostAction({
        getState: deps.getState,
        params: { sessionId, mountId, action, key, isConfirmed },
      }),
    autoMergeRefusalOf: runAutoMergeRefusalOf({ getState: deps.getState }),
    turnOnAutoMerge: turnOnRunAutoMerge({ getState: deps.getState }),
    ...runAutoMergePorts({ getState: deps.getState }),
    pushBranch: (params) => pushAutoBranch({ getState: deps.getState, params }),
    createBackup: (params) => createHistoryBackup(params),
    restoreBackup: (params) => restoreAutoBackup(params),
  };
};
