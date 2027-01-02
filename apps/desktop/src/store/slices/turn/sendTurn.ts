import { isSessionDeleted, releaseTurnAdmission } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { releaseWorktreeWriter } from '../../../features/worktree/worktree';
import { cancelledRunIds } from '../sessions/sessionMutators';
import { closeUnspawnedRun } from './unstartedTurn/closeUnspawnedRun';
import { releaseUnstartedTurn } from './unstartedTurn/releaseUnstartedTurn';
import { closeTurnStartWindow } from './turnStartWindow';
import { bindTurnAgent, markTurnActive, markTurnSettled, waitTurnSettledFor } from './turnSettled';
import { watchStepEnd } from '../workflows/stepEnd/watchStepEnd';
import { admitWorkflowTurn } from './runawayBreaker/admitWorkflowTurn';
import { resetMountContinuationChain } from './mountContinuations';
import { sendHoldingLimitStop } from '../limitStops/sendHoldingLimitStop';
import type { GetFn, SendTurnResult, SetFn, SendTurnInput, TurnLease } from './types';
import { prepareTurn } from './prepareTurn';
import { ensureFullAgents } from '../agents/ensureFullAgents';
import { routeTurn } from './routeTurn';
import { leaseTurnWriter } from './leaseTurnWriter';
import { leaseKeeper } from './folderLease/leaseKeeper';
import { PlaceChanged } from './folderLease/PlaceChanged';
import { waitingTurnRow } from '../agentQueue/waitingTurnRow';
import { formatError } from '@goodboy/ui';
import { releaseTurnWriteSet } from './releaseTurnWriteSet';
import { startTurnRun } from './startTurnRun';
import { buildTurnSpawn } from './buildTurnSpawn';
import { readTurnStream } from './readTurnStream';
import { finalizeTurnStream } from './finalizeTurnStream';
import { appTurnError } from './ownFailure/appTurnError';
import { recoverTurnFailure } from './recoverTurnFailure';
import { closeTurnCapture } from './closeTurnCapture';
import { discardInPlaceCapture } from './discardInPlaceCapture';
import { settleTurn } from './settleTurn';
import { continueOnRequestedMount } from './continueOnRequestedMount';
import { haltRunawayWorkflowAgent } from './haltRunawayWorkflowAgent';
import { announceAgentTurn } from '../permissions/announceAgentTurn';
import { routeAutoChildTurn } from '../../runtime/auto/talk/routeAutoChildTurn';
import { routeAutoUserTurn } from '../../runtime/auto/routeAutoUserTurn';
import { cancelTurn, lookupDeliveryRun } from '../../../features/chat/turn';
import { stopLingeringTurn } from '../../../features/chat/stopLingeringTurn';
import { handDelivery } from './handDelivery';
import { workspaceVerification } from '../project-mounts/verify/workspaceVerification';
import { waitForClusterOverlap } from './clusterOverlap/waitForClusterOverlap';

type DiscardParams = Readonly<{
  error: unknown;
}>;

type RunOnceParams = Readonly<{
  input: SendTurnInput;
  lease: TurnLease;
}>;

const NO_KNOWN_RUN = null;

const OPERATOR_SETTLE_WAIT_MS = 30_000;

const ALREADY_SENT: SendTurnResult = { blockedOverBudget: false, isAlreadySent: true };

const OVER_LIMIT: SendTurnResult = { blockedOverBudget: true };

export const sendTurn = (set: SetFn, get: GetFn) => {
  const runOnce = async ({ input: given, lease }: RunOnceParams): Promise<SendTurnResult> => {
    const input = handDelivery.withId({ input: given });
    await workspaceVerification.settled();
    await ensureFullAgents({ set, get, sessionId: input.sessionId });
    const prepared = await prepareTurn({ set, get, input });
    if (prepared.isDone) {
      return prepared.result;
    }
    const routeCtx = { input, ...prepared.value };
    const routed = await routeTurn({ get, ctx: routeCtx });
    if (routed.isDone) {
      return routed.result;
    }
    const leaseCtx = { ...routeCtx, ...routed.value };
    const leased = await leaseTurnWriter({ set, get, lease, ctx: leaseCtx }).catch(
      (error: unknown) => {
        releaseUnstartedTurn({
          set,
          get,
          sessionId: input.sessionId,
          agentId: leaseCtx.activeAgentId,
        });
        if (error instanceof PlaceChanged) {
          return null;
        }
        throw error;
      },
    );
    if (leased === null) {
      return runOnce({
        input: { ...input, attachments: [], storedAttachments: leaseCtx.attachmentRefs },
        lease,
      });
    }
    if (leased.isDone) {
      return leased.result;
    }
    const startCtx = { ...leaseCtx, ...leased.value };
    const discardUnspawned = async ({ error }: DiscardParams): Promise<never> => {
      releaseUnstartedTurn({
        set,
        get,
        sessionId: input.sessionId,
        agentId: startCtx.activeAgentId,
      });
      await discardInPlaceCapture({ capture: startCtx.inPlaceCapture });
      throw error;
    };
    const started = await startTurnRun({ set, get, ctx: startCtx }).catch((error: unknown) =>
      discardUnspawned({ error }),
    );
    if (started.isDone) {
      await discardInPlaceCapture({ capture: startCtx.inPlaceCapture });
      return started.result;
    }
    const { runId, resolvedAgentId, agentBefore, hasAdmission } = started.value;
    const releaseAdmission = async (): Promise<void> => {
      if (!hasAdmission) {
        return;
      }
      await releaseTurnAdmission({
        db: tauriDatabase,
        agentId: startCtx.activeAgentId,
        runId,
      }).catch((error: unknown) => console.warn('release the turn admission failed', error));
    };
    const closeThenDiscard = async ({ error }: DiscardParams): Promise<never> => {
      await closeUnspawnedRun({
        set,
        get,
        sessionId: input.sessionId,
        agentId: startCtx.activeAgentId,
        resolvedAgentId,
        agentBefore,
        runId,
        error,
      }).catch((closeError: unknown) =>
        get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't close the turn that never started",
          error: closeError,
          sessionId: input.sessionId,
        }),
      );
      return discardUnspawned({ error });
    };
    if (resolvedAgentId !== null && resolvedAgentId !== startCtx.activeAgentId) {
      bindTurnAgent({ agentId: startCtx.activeAgentId, boundAgentId: resolvedAgentId });
    }
    const promptCtx = { ...startCtx, ...started.value };
    const prompt = await import('./buildTurnPrompt')
      .then(({ buildTurnPrompt }) => buildTurnPrompt({ get, ctx: promptCtx }))
      .catch((error: unknown) => closeThenDiscard({ error }));
    const spawnCtx = { ...promptCtx, ...prompt };
    const spawn = await buildTurnSpawn({ set, get, lease, ctx: spawnCtx }).catch((error: unknown) =>
      closeThenDiscard({ error }),
    );
    const ctx = { ...spawnCtx, ...spawn };
    const cancelIfDeleted = async (): Promise<void> => {
      if (await isSessionDeleted({ db: tauriDatabase, id: input.sessionId })) {
        cancelledRunIds.add(runId);
      }
    };
    const stopSpawned = async (): Promise<void> => {
      if (!cancelledRunIds.has(runId)) {
        await cancelIfDeleted();
      }
      if (cancelledRunIds.has(runId)) {
        await cancelTurn(runId);
      }
    };
    const onSpawned = (): void => {
      void stopSpawned().catch((error: unknown) =>
        console.warn('stopping the run that spawned after its stop failed', error),
      );
      if (cancelledRunIds.has(runId)) {
        return;
      }
      ctx.progress.hasSpawned = true;
      leaseKeeper.stop({ holder: startCtx.activeAgentId });
      void releaseAdmission();
      input.onStarted?.();
    };
    try {
      await cancelIfDeleted();
      if (!cancelledRunIds.has(runId)) {
        await readTurnStream({ set, get, ctx, onSpawned });
      }
      await finalizeTurnStream({ set, get, ctx }).catch((error: unknown) => {
        throw appTurnError.create({ cause: error });
      });
    } catch (err) {
      const recovered = await recoverTurnFailure({ set, get, lease, ctx, err, runOnce });
      if (recovered !== null) {
        return recovered;
      }
    } finally {
      if (!ctx.progress.hasSpawned) {
        await releaseAdmission();
      }
      await closeTurnCapture({ get, ctx });
    }
    return await settleTurn({ set, get, ctx });
  };
  const run = async (input: SendTurnInput): Promise<SendTurnResult> => {
    if (input.origin !== 'mount-continuation') {
      resetMountContinuationChain({ sessionId: input.sessionId });
    }
    if (input.origin === undefined || input.origin === 'operator') {
      void get().flushChatLinks({ sessionId: input.sessionId });
    }
    const autoResult = await routeAutoUserTurn({ get, input });
    if (autoResult !== null) {
      return autoResult;
    }
    const childResult = await routeAutoChildTurn({ get, input });
    if (childResult !== null) {
      return childResult;
    }
    if (input.origin === 'operator' && input.agentId !== undefined) {
      await stopLingeringTurn({ agentId: input.agentId });
      await waitTurnSettledFor({ agentId: input.agentId, ms: OPERATOR_SETTLE_WAIT_MS });
    }
    if (input.agentId !== undefined && input.origin === 'workflow') {
      const admission = await admitWorkflowTurn({
        get,
        sessionId: input.sessionId,
        agentId: input.agentId,
      });
      if (admission === 'tripped') {
        return haltRunawayWorkflowAgent({
          set,
          get,
          sessionId: input.sessionId,
          agentId: input.agentId,
        });
      }
      if (admission === 'overLimit') {
        return OVER_LIMIT;
      }
    }
    const callerDeliveryId = handDelivery.isHandSent({ input }) ? input.deliveryId : undefined;
    if (callerDeliveryId !== undefined) {
      const isClaimed = handDelivery.claim({ deliveryId: callerDeliveryId });
      const existing = isClaimed
        ? await lookupDeliveryRun({ deliveryId: callerDeliveryId }).catch(() => NO_KNOWN_RUN)
        : null;
      if (!isClaimed || existing !== null) {
        if (isClaimed) {
          handDelivery.release({ deliveryId: callerDeliveryId });
        }
        return ALREADY_SENT;
      }
    }
    const lease: TurnLease = {
      path: null,
      holder: null,
      token: null,
      attemptId: undefined,
      writeSet: [],
      writeSetHolder: null,
    };
    const settledAgentId = input.agentId ?? get().selectedAgentId[input.sessionId] ?? null;
    if (settledAgentId !== null) {
      markTurnActive({ agentId: settledAgentId });
    }
    let failure: string | null = null;
    try {
      const overlap = await waitForClusterOverlap({ set, get, input });
      if (overlap !== 'proceed') {
        return { blockedOverBudget: false, isWriterLeaseDenied: overlap === 'timed_out' };
      }
      return await runOnce({ input, lease });
    } catch (error) {
      failure = formatError(error);
      throw error;
    } finally {
      if (settledAgentId !== null) {
        await waitingTurnRow.close({ set, get, agentId: settledAgentId, input, failure });
      }
      if (callerDeliveryId !== undefined) {
        handDelivery.release({ deliveryId: callerDeliveryId });
      }
      if (input.agentId !== undefined) {
        closeTurnStartWindow({ agentId: input.agentId });
      }
      const { path, holder, attemptId } = lease;
      const heldWriter = path !== null && holder !== null;
      if (heldWriter) {
        await releaseWorktreeWriter({ path, holder });
      }
      await releaseTurnWriteSet({ get, sessionId: input.sessionId, lease });
      if (heldWriter || attemptId !== undefined) {
        void get().drainResolveQueue({
          sessionId: input.sessionId,
          ...(attemptId !== undefined && { endedAttemptId: attemptId }),
        });
      }
      void continueOnRequestedMount({ get, run, input }).catch((error) =>
        console.error('mount continuation failed', error),
      );
      if (settledAgentId !== null) {
        markTurnSettled({ agentId: settledAgentId });
        announceAgentTurn({ sessionId: input.sessionId, agentId: settledAgentId });
        watchStepEnd({ set, get, sessionId: input.sessionId, agentId: settledAgentId });
        void get().drainAgentQueue({ sessionId: input.sessionId, agentId: settledAgentId });
      }
    }
  };
  return (input: SendTurnInput): Promise<SendTurnResult> =>
    sendHoldingLimitStop({ set, get, input, send: run });
};
