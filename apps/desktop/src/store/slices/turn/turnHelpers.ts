import { selectTaskModel } from '../../runtime/models/selectTaskModel';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { formatError } from '@goodboy/ui';
import {
  assessPlanReadiness,
  extractHandoff,
  extractMaterializeRequests,
  extractScoutDomains,
  isLedgerOverBudget,
  keepLockedHeadings,
  loadDecisionLedger,
  SLOT_BUDGETS,
  type ExtractedHandoff,
} from '@goodboy/core/context';
import { Summarizer } from '@goodboy/core/summarizer';
import { captureArtifactFromTurnText } from '@goodboy/core/artifacts';
import type { ArtifactCaptureError, ParsedArtifact } from '@goodboy/core/artifacts';
import {
  insertProviderRun,
  insertTelemetry,
  countContextSlotHistoryForSession,
  listContextSlotHistory,
  listContextSlotsForSession,
  listTelemetryForSession,
  summarizeSessionTelemetry,
  summarizeWorkspaceProviderTelemetry,
  summarizeWorkspaceTelemetry,
  updateProviderRunStatus,
  updateAgentDomains,
  upsertContextSlot,
} from '@goodboy/db';
import type {
  AgentId,
  ContextSlot,
  SessionArtifact,
  GoalAttachment,
  IsoDateTime,
  MessageAttachment,
  MountId,
  PlanId,
  PlanWithCount,
  ProviderId,
  ProviderRunId,
  SessionId,
  TaskModelPreference,
  TelemetryRecord,
  TelemetryRecordId,
  WireframeArtifactMetadata,
  WorkflowRunId,
} from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { recordNudgeShown } from '../nudges/recordNudgeShown';
import { isQuestionTurn } from './childTurn/isQuestionTurn';
import { isLeadSession } from './isLeadSession';
import { userEditedSlotKeysOf } from './userEditedSlotKeysOf';
import {
  appendArtifactProvenanceOmission,
  completeArtifactRun,
  loadArtifactProvenance,
} from '../../../features/artifacts/artifactProvenance';
import { recordArtifactAssumptions } from '../../../features/artifacts/recordArtifactAssumptions';
import { reviseArtifactForAgent } from '../../../features/artifacts/reviseArtifactForAgent';
import { capturedWireframeFidelity } from '../../../features/wireframes/capturedWireframeFidelity';
import { requestedWireframeFidelity } from '../../../features/wireframes/wireframeFidelity';
import type { AgentKind } from '../../../features/session/agent-kind';
import { hasActiveWorkflowRun } from '../../../features/workflows/activeWorkflowRuns';
import { isWorkflowStepAgent } from '../../../features/workflows/isWorkflowStepAgent';
import { kindReadsAttachment } from '../../../features/providers/attachment-routing';
import { cooldownWindowEnd, routeTaskModel } from '../../../features/providers/taskModelRouting';
import {
  listPlansForSession as invokeListPlansForSession,
  upsertPlan as invokeUpsertPlan,
} from '../../../features/plans/plans';
import {
  createArtifact as invokeCreateArtifact,
  listArtifactsForSession as invokeListArtifactsForSession,
} from '../../../features/artifacts/artifacts';
import { buildProviderSpendBreakdown, loadCurrentProviderBudgetStatuses } from '../budget';
import type { SessionNudge } from '../nudges/state';
import type { SetFn, GetFn } from '../../slice-types';
import {
  deferredMaterializeNote,
  runMaterializationBatch,
} from '../project-mounts/materializationGate';
import { admitProjectMount } from '../project-mounts/admitProjectMount';
import { sessionAwaitsPullRequest } from '../github/sessionAwaitsPullRequest';
import { selectMountById } from '../project-mounts/selectors';
import { mountContinuationRefusal, queueMountContinuation } from './mountContinuations';
import { summarizerFailureNotice, summarizerNoticeKey } from './summarizerFailureNotice';
import { runHelperTask } from '../providerLimits/runHelperTask';
import { sessionById } from '../sessions/sessionIndex';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { selectBlockedModels } from '../providers/selectBlockedModels';
import { liveEnabledProviders } from '../../runtime/models/liveEnabledProviders';
import { sessionReads } from '../../runtime/state-writes/sessionReads';

type AttachmentsBlockParams = {
  readonly scope: string;
  readonly paths: ReadonlyArray<string>;
};

const composeAttachmentsBlock = ({ scope, paths }: AttachmentsBlockParams): string =>
  `**Attached** (${scope}) read each path with your Read tool before relying on it:\n${paths
    .map((path) => `- ${path}`)
    .join('\n')}`;

export const buildAttachmentPromptBlock = (refs: ReadonlyArray<MessageAttachment>): string =>
  composeAttachmentsBlock({
    scope: 'this message',
    paths: refs.map((ref) => ref.relPath),
  });

export const buildGoalAttachmentsBlock = (
  kind: AgentKind,
  attachments: ReadonlyArray<GoalAttachment>,
  { isKickoff }: { isKickoff: boolean },
): string => {
  if (!isKickoff) {
    return '';
  }
  const relevant = attachments.filter((att) => kindReadsAttachment(att, kind));
  if (relevant.length === 0) {
    return '';
  }
  return composeAttachmentsBlock({
    scope: 'session goal, read only what your role needs',
    paths: relevant.map((att) => att.relPath),
  });
};

export const toRelPath = (absPath: string, workingDir: string): string => {
  if (!workingDir) {
    return absPath;
  }
  const root = workingDir.endsWith('/') ? workingDir : `${workingDir}/`;
  return absPath.startsWith(root) ? absPath.slice(root.length) : absPath;
};

type SummarizerQueueEntry = {
  readonly turnInput: string;
  readonly turnOutput: string;
  readonly mode?: 'turn' | 'consolidate';
  readonly consolidatedAfter?: string;
  readonly workingDir: string | null;
  readonly oversizeRetried: boolean;
  readonly taskModelOverride?: TaskModelPreference;
  readonly turnCount?: number;
  readonly isRequested?: boolean;
  readonly agentId?: AgentId;
  readonly leadSource?: 'user' | 'agent';
};

type SummarizerTaskQueue = {
  inFlight: boolean;
  scheduled: SummarizerQueueEntry | null;
  queued: ReadonlyArray<SummarizerQueueEntry>;
};

export const summarizerQueues = new Map<SessionId, SummarizerTaskQueue>();

const MAX_MERGED_TURN_CHARS = 20_000;

type TurnLabelParams = {
  readonly entry: SummarizerQueueEntry;
  readonly index: number;
};

const turnLabelOf = ({ entry, index }: TurnLabelParams): string => {
  if (entry.leadSource === undefined) {
    return `Turn ${index + 1}:`;
  }
  return `Turn ${index + 1} (${entry.leadSource === 'user' ? 'user' : 'agent'}):`;
};

const omittedTurnsNote = (count: number): string =>
  `[${count} earlier turn${count === 1 ? '' : 's'} omitted, over budget]`;

export const mergeQueuedSummarizerEntries = (
  entries: ReadonlyArray<SummarizerQueueEntry>,
): SummarizerQueueEntry => {
  const latest = entries[entries.length - 1]!;
  if (entries.length === 1) {
    return latest;
  }

  const kept: SummarizerQueueEntry[] = [];
  let usedChars = 0;
  let breakIndex = -1;
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index]!;
    const size = entry.turnInput.length + entry.turnOutput.length;
    if (kept.length > 0 && usedChars + size > MAX_MERGED_TURN_CHARS) {
      breakIndex = index;
      break;
    }
    kept.unshift(entry);
    usedChars += size;
  }

  const omitted = breakIndex >= 0 ? breakIndex + 1 : 0;
  const note = omitted > 0 ? [omittedTurnsNote(omitted)] : [];
  const turnInput = [
    ...note,
    ...kept.map((entry, index) => `${turnLabelOf({ entry, index })}\n${entry.turnInput}`),
  ].join('\n\n---\n\n');
  const turnOutput = [
    ...note,
    ...kept.map((entry, index) => `${turnLabelOf({ entry, index })}\n${entry.turnOutput}`),
  ].join('\n\n---\n\n');

  return {
    turnInput,
    turnOutput,
    workingDir: latest.workingDir,
    oversizeRetried: false,
    turnCount: entryTurns({ entries }),
    ...(entries.some((entry) => entry.leadSource !== undefined) && {
      leadSource: entries.some((entry) => entry.leadSource === 'user')
        ? ('user' as const)
        : ('agent' as const),
    }),
    ...(latest.taskModelOverride != null && { taskModelOverride: latest.taskModelOverride }),
    ...(latest.agentId !== undefined &&
      entries.every((entry) => entry.agentId === latest.agentId) && { agentId: latest.agentId }),
  };
};

type EntryTurnsParams = {
  readonly entries: ReadonlyArray<SummarizerQueueEntry>;
};

const entryTurns = ({ entries }: EntryTurnsParams): number =>
  entries
    .filter((entry) => entry.mode !== 'consolidate')
    .reduce((total, entry) => total + (entry.turnCount ?? 1), 0);

type SyncPendingParams = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
};

const syncSummarizerPending = ({ set, sessionId }: SyncPendingParams): void => {
  const queue = summarizerQueues.get(sessionId);
  const waiting =
    queue == null ? [] : [...(queue.scheduled === null ? [] : [queue.scheduled]), ...queue.queued];
  const pending = {
    turns: entryTurns({ entries: waiting }),
    isUpdateQueued: waiting.some((entry) => entry.isRequested === true),
  };
  set((state) => {
    const current = state.summarizerPending[sessionId];
    if (current?.turns === pending.turns && current.isUpdateQueued === pending.isUpdateQueued) {
      return {};
    }
    return { summarizerPending: { ...state.summarizerPending, [sessionId]: pending } };
  });
};

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly entry: SummarizerQueueEntry;
};

type MergeTelemetryParams = {
  readonly refreshed: ReadonlyArray<TelemetryRecord>;
  readonly current: ReadonlyArray<TelemetryRecord>;
};

const mergeTelemetry = ({
  refreshed,
  current,
}: MergeTelemetryParams): ReadonlyArray<TelemetryRecord> => {
  const recordsById = new Map(refreshed.map((record) => [record.id, record]));
  for (const record of current) {
    if (recordsById.has(record.id)) {
      continue;
    }
    recordsById.set(record.id, record);
  }
  return [...recordsById.values()];
};

export const scheduleIdle = ({ run }: { readonly run: () => void }): void => {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => run());
    return;
  }
  queueMicrotask(run);
};

const runQueuedSummarizer = ({ set, get, sessionId, entry }: Params): void => {
  const started = summarizerQueues.get(sessionId);
  if (started != null) {
    started.scheduled = null;
  }
  syncSummarizerPending({ set, sessionId });
  void runSummarizer({ set, get, sessionId, entry }).finally(() => {
    const queue = summarizerQueues.get(sessionId);
    if (queue == null) {
      syncSummarizerPending({ set, sessionId });
      return;
    }
    const pending = queue.queued;
    if (pending.length === 0) {
      summarizerQueues.delete(sessionId);
      syncSummarizerPending({ set, sessionId });
      void get().maybeAutoAdvanceWorkflow(sessionId);
      return;
    }
    const turns = pending.filter((entry) => entry.mode !== 'consolidate');
    const consolidation = pending.filter((entry) => entry.mode === 'consolidate').at(-1);
    queue.queued = turns.length > 0 && consolidation !== undefined ? [consolidation] : [];
    const next =
      turns.length > 0 || consolidation === undefined
        ? mergeQueuedSummarizerEntries(turns.length > 0 ? turns : pending)
        : consolidation;
    queue.scheduled = next;
    syncSummarizerPending({ set, sessionId });
    scheduleIdle({ run: () => runQueuedSummarizer({ set, get, sessionId, entry: next }) });
  });
};

const reenqueueSummarizer = ({ set, get, sessionId, entry }: Params): void => {
  const queue = summarizerQueues.get(sessionId);
  if (queue != null && queue.queued.length > 0) {
    return;
  }
  enqueueSummarizerEntry({ set, get, sessionId, entry });
};

const enqueueSummarizerEntry = ({ set, get, sessionId, entry }: Params): void => {
  let queue = summarizerQueues.get(sessionId);
  if (!queue) {
    queue = { inFlight: false, scheduled: null, queued: [] };
    summarizerQueues.set(sessionId, queue);
  }

  if (queue.inFlight) {
    queue.queued = [...queue.queued, entry];
    syncSummarizerPending({ set, sessionId });
    return;
  }

  queue.inFlight = true;
  queue.scheduled = entry;
  queue.queued = [];
  syncSummarizerPending({ set, sessionId });
  scheduleIdle({ run: () => runQueuedSummarizer({ set, get, sessionId, entry }) });
};

type EnqueueParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly turnInput: string;
  readonly turnOutput: string;
  readonly workingDir: string | null;
  readonly taskModelOverride?: TaskModelPreference;
  readonly agentId?: AgentId;
  readonly leadSource?: 'user' | 'agent';
};

export const enqueueSummarizer = ({
  set,
  get,
  sessionId,
  turnInput,
  turnOutput,
  workingDir,
  taskModelOverride,
  agentId,
  leadSource,
}: EnqueueParams): void => {
  enqueueSummarizerEntry({
    set,
    get,
    sessionId,
    entry: {
      turnInput,
      turnOutput,
      workingDir,
      oversizeRetried: false,
      ...(taskModelOverride && { taskModelOverride }),
      ...(agentId !== undefined && { agentId }),
      ...(leadSource !== undefined && { leadSource }),
    },
  });
};

type ConsolidationParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly after: string;
  readonly isRequested?: boolean;
};

export const enqueueContextConsolidation = ({
  set,
  get,
  sessionId,
  after,
  isRequested = false,
}: ConsolidationParams): void => {
  const queue = summarizerQueues.get(sessionId);
  const queuedConsolidation = queue?.queued.find((entry) => entry.mode === 'consolidate');
  if (queuedConsolidation !== undefined && queue !== undefined) {
    if (isRequested && queuedConsolidation.isRequested !== true) {
      queue.queued = queue.queued.map((entry) =>
        entry === queuedConsolidation ? { ...entry, isRequested: true } : entry,
      );
      syncSummarizerPending({ set, sessionId });
    }
    return;
  }
  enqueueSummarizerEntry({
    set,
    get,
    sessionId,
    entry: {
      turnInput: '',
      turnOutput: '',
      mode: 'consolidate',
      consolidatedAfter: after,
      workingDir: null,
      oversizeRetried: false,
      ...(isRequested && { isRequested }),
    },
  });
};

class SummarizerModelsExhausted extends Error {}

const runSummarizer = async ({ set, get, sessionId, entry }: Params): Promise<void> => {
  const { turnInput, turnOutput, workingDir } = entry;
  const now = (): IsoDateTime => new Date().toISOString() as IsoDateTime;

  const session = sessionById(get().sessions, sessionId);
  if (!session) {
    return;
  }
  const connectedProviders = autoRoutableProviders({ providers: get().providers });
  const enabledProviders = liveEnabledProviders({ state: get(), sessionId }) ?? null;
  const taskModel =
    entry.taskModelOverride ??
    routeTaskModel({
      taskModel: selectTaskModel({ state: get(), sessionId, task: 'summarizer' }),
      connectedProviders,
      enabledProviders,
      cooldowns: get().providerCooldowns,
      hidden: selectBlockedModels({ state: get() }),
      nowMs: Date.now(),
    });

  if (taskModel === null) {
    const windowEnd = cooldownWindowEnd({ cooldowns: get().providerCooldowns, nowMs: Date.now() });
    set((state) => {
      const prev = state.summarizerStatus[sessionId];
      return {
        summarizerStatus: {
          ...state.summarizerStatus,
          [sessionId]: {
            status: 'error',
            lastUpdate: now(),
            error: 'every summarizer provider is cooling down',
            lastUsage: prev?.lastUsage ?? null,
            lastAttempt: { turnInput, turnOutput, workingDir },
          },
        },
      };
    });
    void get().emitNotification({
      kind: 'error',
      severity: 'error',
      title: 'Summarizer paused',
      body: 'every summarizer provider is cooling down',
      sessionId,
      action: { kind: 'retry-summarizer', sessionId },
      coalesceKey: `summarizer-cooling:${sessionId}:${windowEnd ?? 'unknown'}`,
    });
    return;
  }

  set((state) => {
    const prev = state.summarizerStatus[sessionId];
    return {
      summarizerStatus: {
        ...state.summarizerStatus,
        [sessionId]: {
          status: 'running',
          lastUpdate: prev?.lastUpdate ?? null,
          error: null,
          lastUsage: prev?.lastUsage ?? null,
          lastAttempt: { turnInput, turnOutput, workingDir },
        },
      },
    };
  });

  let failedModel = taskModel;
  try {
    const prevSlots = get().sessionSlots[sessionId] ?? [];
    const slotValueSnapshot = new Map(prevSlots.map((slot) => [slot.key, slot.value]));
    const decisions = await loadDecisionLedger({ db: tauriDatabase, sessionId });
    const isConsolidation = entry.mode === 'consolidate';
    const isLead = isLeadSession({ get, sessionId });
    const locks = isLead
      ? await userEditedSlotKeysOf({ sessionId, slots: prevSlots })
      : { keys: [], headings: [] };
    const lockedKeys = locks.keys;
    const turnSource = entry.leadSource === 'user' ? 'user' : 'agent';
    const chain = await runHelperTask({
      set,
      get,
      sessionId,
      first: taskModel,
      run: async (model) => {
        try {
          return await new Summarizer({
            providerId: model.providerId,
            model: model.model,
            ...(model.effort != null && { effort: model.effort }),
            invokeFn: invokeCommand,
            ...(workingDir !== null && { workingDir }),
          }).summarize({
            prevSlots,
            decisions,
            turnInput,
            turnOutput,
            mode: isConsolidation ? 'consolidate' : 'turn',
            ...(isLead && {
              isLead,
              lockedKeys,
              lockedHeadings: locks.headings,
              turnSource,
            }),
          });
        } catch (err) {
          if (import.meta.env.DEV) {
            console.warn(`[summarizer] failed for session ${sessionId}: ${formatError(err)}`);
          }
          throw err;
        }
      },
    });
    if (!chain.ok) {
      failedModel = chain.model;
      throw new SummarizerModelsExhausted(chain.error);
    }
    const result = chain.value;
    const usedModel = chain.model;

    const newGoal = isLead && turnSource === 'user' ? result.delta.newGoal : undefined;
    const summaryNow = slotValueSnapshot.get('last_output_summary') ?? '';
    const slotUpserts = result.delta.upserts
      .filter(
        (upsert) =>
          upsert.key !== 'decisions' &&
          !lockedKeys.includes(upsert.key) &&
          !(newGoal !== undefined && upsert.key === 'goal'),
      )
      .map((upsert) =>
        isLead && upsert.key === 'last_output_summary' && locks.headings.length > 0
          ? {
              ...upsert,
              value: keepLockedHeadings({
                next: upsert.value,
                current: summaryNow,
                headings: locks.headings,
              }),
            }
          : upsert,
      );
    const upsertResults = await Promise.all(
      slotUpserts.map(async (upsert) => {
        const existing = (get().sessionSlots[sessionId] ?? []).find((s) => s.key === upsert.key);
        if (existing?.value !== slotValueSnapshot.get(upsert.key)) {
          return {
            key: upsert.key,
            value: upsert.value,
            previousValue: null,
            didChange: false,
            hasConflict: true,
          };
        }
        const didChange = existing?.value !== upsert.value;
        const previousValue = existing != null && didChange ? existing.value : null;
        const next: ContextSlot = {
          key: upsert.key,
          value: upsert.value,
          enabled: existing?.enabled ?? true,
        };
        await upsertContextSlot(tauriDatabase, sessionId, next, 'summarizer');
        return {
          key: upsert.key,
          value: upsert.value,
          previousValue,
          didChange,
          hasConflict: false,
        };
      }),
    );
    const changedSlots = new Set(
      upsertResults
        .filter((upsert) => upsert.didChange && !upsert.hasConflict)
        .map((upsert) => upsert.key),
    );
    const changedKeys = upsertResults
      .filter(
        (upsert): upsert is typeof upsert & { previousValue: string } =>
          upsert.previousValue !== null,
      )
      .map((upsert) => upsert.key);
    if (result.delta.decisionOps.length > 0) {
      const applied = await get().applySessionDecisionOps({
        sessionId,
        ops: result.delta.decisionOps,
        actor: { author: 'summarizer', agentId: null, turnOrdinal: null },
        ...(entry.consolidatedAfter !== undefined && {
          consolidatedAfter: entry.consolidatedAfter,
        }),
        ...(entry.agentId !== undefined && { agentId: entry.agentId }),
      });
      if (!isConsolidation && isLedgerOverBudget({ ledger: applied.ledger })) {
        enqueueContextConsolidation({
          set,
          get,
          sessionId,
          after: 'decisions went over budget',
        });
      }
    }
    const hasConflict = upsertResults.some((upsert) => upsert.hasConflict);
    const hasChangedOversizeSlot = upsertResults.some(
      (upsert) =>
        !upsert.hasConflict &&
        upsert.didChange &&
        upsert.value.length > SLOT_BUDGETS[upsert.key] * 2,
    );
    if (hasConflict) {
      reenqueueSummarizer({ set, get, sessionId, entry });
    }
    if (!hasConflict && hasChangedOversizeSlot && !entry.oversizeRetried) {
      reenqueueSummarizer({
        set,
        get,
        sessionId,
        entry: { ...entry, oversizeRetried: true },
      });
    }

    if (
      sessionAwaitsPullRequest({ state: get(), sessionId }) &&
      result.delta.upserts.some((u) => /github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+/.test(u.value))
    ) {
      void get()
        .refreshSessionPr(sessionId, { force: true })
        .then(() => void get().refreshSessionPrDetail(sessionId, { force: true }));
    }

    const summarizerRunId = crypto.randomUUID() as ProviderRunId;
    const startedAt = now();

    const [
      refreshed,
      ,
      sessionSummary,
      workspaceSummary,
      telemetry,
      providerSummaries,
      providerBudgetStatus,
      slotHistoryCounts,
      openHistory,
    ] = await Promise.all([
      listContextSlotsForSession(tauriDatabase, sessionId),
      insertProviderRun(tauriDatabase, {
        id: summarizerRunId,
        sessionId,
        provider: usedModel.providerId,
        model: result.model,
        status: { kind: 'streaming', startedAt },
        createdAt: startedAt,
      })
        .then(() =>
          updateProviderRunStatus(tauriDatabase, summarizerRunId, {
            kind: 'succeeded',
            finishedAt: now(),
          }),
        )
        .then(() => {
          const record: TelemetryRecord = {
            id: crypto.randomUUID() as TelemetryRecordId,
            runId: summarizerRunId,
            sessionId,
            kind: 'summarizer',
            provider: usedModel.providerId,
            model: result.model,
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
            cachedInputTokens: result.usage.cachedInputTokens,
            cacheCreationInputTokens: result.usage.cacheCreationInputTokens,
            estimatedCostUsd: result.usage.estimatedCostUsd,
            recordedAt: now(),
          };
          return insertTelemetry(tauriDatabase, record);
        }),
      summarizeSessionTelemetry(tauriDatabase, sessionId),
      summarizeWorkspaceTelemetry(tauriDatabase, session.workspaceId),
      listTelemetryForSession(tauriDatabase, sessionId),
      summarizeWorkspaceProviderTelemetry(tauriDatabase, session.workspaceId),
      loadCurrentProviderBudgetStatuses(),
      countContextSlotHistoryForSession(tauriDatabase, sessionId),
      Promise.all(
        changedKeys
          .filter((key) => get().slotHistory[sessionId]?.[key] !== undefined)
          .map(
            async (key) =>
              [key, await listContextSlotHistory(tauriDatabase, sessionId, key)] as const,
          ),
      ),
    ]);

    set((state) => ({
      sessionSlots: { ...state.sessionSlots, [sessionId]: refreshed },
      slotHistory: {
        ...state.slotHistory,
        [sessionId]: {
          ...(state.slotHistory[sessionId] ?? {}),
          ...Object.fromEntries(openHistory),
        },
      },
      slotHistoryCounts: { ...state.slotHistoryCounts, [sessionId]: slotHistoryCounts },
      sessionSummary,
      workspaceSummary,
      sessionTelemetry: {
        ...state.sessionTelemetry,
        [sessionId]: mergeTelemetry({
          refreshed: telemetry,
          current: state.sessionTelemetry[sessionId] ?? [],
        }),
      },
      summarizerStatus: {
        ...state.summarizerStatus,
        [sessionId]: {
          status: 'idle',
          lastUpdate: now(),
          error: null,
          lastUsage: {
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
            estimatedCostUsd: result.usage.estimatedCostUsd,
          },
          lastAttempt: null,
        },
      },
      summarizerRounds: {
        ...state.summarizerRounds,
        [sessionId]: {
          finishedAt: now(),
          mode: isConsolidation ? 'consolidate' : 'turn',
          turns: isConsolidation ? 0 : (entry.turnCount ?? 1),
          provider: usedModel.providerId,
          model: result.model,
          effort: usedModel.effort ?? null,
          inputTokens: result.usage.inputTokens,
          outputTokens: result.usage.outputTokens,
          costUsd: result.usage.estimatedCostUsd,
          changed: {
            goal: changedSlots.has('goal'),
            decisions: result.delta.decisionOps.length,
            summary: changedSlots.has('last_output_summary'),
          },
          ...(newGoal !== undefined && { newGoal }),
        },
      },
      providerSpendBreakdown: buildProviderSpendBreakdown(providerSummaries),
      providerBudgetStatus,
    }));
    void get().resolveNotifications([summarizerNoticeKey({ sessionId })]);
  } catch (err) {
    const message = formatError(err);
    if (import.meta.env.DEV && !(err instanceof SummarizerModelsExhausted)) {
      console.warn(`[summarizer] failed for session ${sessionId}: ${message}`);
    }
    set((state) => {
      const prev = state.summarizerStatus[sessionId];
      return {
        summarizerStatus: {
          ...state.summarizerStatus,
          [sessionId]: {
            status: 'error',
            lastUpdate: now(),
            error: message,
            lastUsage: prev?.lastUsage ?? null,
            lastAttempt: prev?.lastAttempt ?? { turnInput, turnOutput, workingDir },
          },
        },
      };
    });
    const notice = summarizerFailureNotice({ providerId: failedModel.providerId, message });
    void get().emitNotification({
      kind: 'error',
      severity: 'error',
      title: 'Summarizer failed',
      body: notice.body,
      sessionId,
      action: { kind: 'retry-summarizer', sessionId },
      coalesceKey: summarizerNoticeKey({ sessionId }),
      isOnce: true,
    });
  }
};

type CaptureArtifactsParams = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly agentName?: string | null;
  readonly assistantText: string;
  readonly emittingProvider: ProviderId | null;
  readonly sourceTurnId: string;
  readonly workflowRunId?: WorkflowRunId | undefined;
  readonly captureMode?: 'new' | 'revise' | undefined;
};

export type CapturedArtifacts = {
  readonly plan: PlanWithCount | null;
  readonly artifact: SessionArtifact | null;
  readonly error: ArtifactCaptureError | null;
};

const NOTHING_CAPTURED: CapturedArtifacts = { plan: null, artifact: null, error: null };

type OverrideFidelityParams = {
  readonly agentId: AgentId;
  readonly agentName: string | null;
  readonly parsed: Extract<ParsedArtifact, { readonly kind: 'wireframe' }>;
};

const overrideWireframeFidelity = async ({
  agentId,
  agentName,
  parsed,
}: OverrideFidelityParams): Promise<WireframeArtifactMetadata> => {
  const provenance = await loadArtifactProvenance(agentId).catch(() => null);
  const decision = capturedWireframeFidelity({
    requested: requestedWireframeFidelity({ agentName }),
    hasDesignSource: provenance?.hasDesignEvidence === true,
  });
  if (decision.note !== null) {
    await appendArtifactProvenanceOmission({ agentId, note: decision.note }).catch(() => undefined);
  }
  return { ...parsed.metadata, fidelity: decision.fidelity };
};

export const captureArtifactsFromTurn = async ({
  set,
  sessionId,
  agentId,
  agentName = null,
  assistantText,
  emittingProvider,
  sourceTurnId,
  workflowRunId,
  captureMode,
}: CaptureArtifactsParams): Promise<CapturedArtifacts> => {
  if (isQuestionTurn({ assistantText, agentId }) || captureMode === 'revise') {
    return NOTHING_CAPTURED;
  }
  await recordArtifactAssumptions({ agentId, assistantText });
  const captured = captureArtifactFromTurnText({ assistantText, emittingProvider });
  if (captured.status === 'none') {
    return NOTHING_CAPTURED;
  }
  if (captured.status === 'error') {
    return { plan: null, artifact: null, error: captured };
  }
  const parsed = captured.artifact;
  try {
    if (parsed.kind === 'plan' && captureMode !== 'new') {
      await invokeUpsertPlan({
        sessionId,
        agentId,
        ...(workflowRunId !== undefined && { workflowRunId }),
        title: parsed.title,
        bodyMd: parsed.sourceText,
        ...(parsed.metadata.clusters && { clusters: parsed.metadata.clusters }),
        sourceTurnId,
      });
      const plansRead = sessionReads.plans({ sessionId });
      const artifactsRead = sessionReads.artifacts({ sessionId });
      const refreshed = await invokeListPlansForSession(sessionId);
      const refreshedArtifacts = await invokeListArtifactsForSession(sessionId).catch(
        (err: unknown) => {
          if (import.meta.env.DEV) {
            console.warn(
              `[artifact-capture] artifact refresh failed for session ${sessionId}: ${formatError(err)}`,
            );
          }
          return null;
        },
      );
      set((state) => ({
        ...(plansRead.isCurrent() && {
          sessionPlans: { ...state.sessionPlans, [sessionId]: refreshed },
        }),
        ...(refreshedArtifacts === null || !artifactsRead.isCurrent()
          ? {}
          : { sessionArtifacts: { ...state.sessionArtifacts, [sessionId]: refreshedArtifacts } }),
      }));
      const plan =
        refreshed.find((p) => p.title === parsed.title && p.bodyMd === parsed.sourceText) ??
        refreshed[0] ??
        null;
      return { plan, artifact: null, error: null };
    }
    const metadata =
      parsed.kind === 'wireframe'
        ? await overrideWireframeFidelity({ agentId, agentName, parsed })
        : parsed.metadata;
    const revised =
      captureMode === 'new'
        ? null
        : await reviseArtifactForAgent({
            sessionId,
            agentId,
            kind: parsed.kind,
            title: parsed.title,
            sourceFormat: parsed.sourceFormat,
            sourceText: parsed.sourceText,
            metadata,
            sourceTurnId,
          });
    const artifact =
      revised ??
      (await invokeCreateArtifact({
        sessionId,
        agentId,
        workflowRunId: workflowRunId ?? null,
        kind: parsed.kind,
        schemaVersion: parsed.schemaVersion,
        title: parsed.title,
        sourceFormat: parsed.sourceFormat,
        sourceText: parsed.sourceText,
        metadata,
        sourceTurnId,
      }));
    await completeArtifactRun({ agentId }).catch(() => undefined);
    const artifactsRead = sessionReads.artifacts({ sessionId });
    const plansRead = parsed.kind === 'plan' ? sessionReads.plans({ sessionId }) : null;
    const refreshed = await invokeListArtifactsForSession(sessionId);
    const refreshedPlans =
      parsed.kind === 'plan' ? await invokeListPlansForSession(sessionId) : null;
    set((state) => ({
      ...(artifactsRead.isCurrent() && {
        sessionArtifacts: { ...state.sessionArtifacts, [sessionId]: refreshed },
      }),
      ...(refreshedPlans === null || plansRead === null || !plansRead.isCurrent()
        ? {}
        : { sessionPlans: { ...state.sessionPlans, [sessionId]: refreshedPlans } }),
    }));
    return { plan: null, artifact, error: null };
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn(`[artifact-capture] failed for session ${sessionId}: ${formatError(err)}`);
    }
    return {
      plan: null,
      artifact: null,
      error: {
        status: 'error',
        code: 'invalid_payload',
        message: formatError(err),
      },
    };
  }
};

type CaptureScoutDomainsParams = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly agentKind: AgentKind;
  readonly assistantText: string;
};

export const captureScoutDomainsFromTurn = async ({
  set,
  sessionId,
  agentId,
  agentKind,
  assistantText,
}: CaptureScoutDomainsParams): Promise<ReadonlyArray<string> | null> => {
  if (agentKind !== 'scout') {
    return null;
  }
  const domains = extractScoutDomains(assistantText);
  if (domains === null) {
    return null;
  }
  try {
    await updateAgentDomains({ db: tauriDatabase, id: agentId, domains });
    set((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [sessionId]: (state.sessionPhaseRuns[sessionId] ?? []).map((agent) =>
          agent.id === agentId ? { ...agent, domains } : agent,
        ),
      },
    }));
    return domains;
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn(`[scout-domains] failed for agent ${agentId}: ${formatError(err)}`);
    }
    return null;
  }
};

type CaptureMaterializeParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly runId: ProviderRunId;
  readonly assistantText: string;
  readonly boundMountId: MountId | null;
};

export const captureMaterializeRequestsFromTurn = async ({
  get,
  sessionId,
  agentId,
  runId,
  assistantText,
  boundMountId,
}: CaptureMaterializeParams): Promise<void> => {
  const requests = extractMaterializeRequests(assistantText);
  if (requests.length === 0) {
    return;
  }
  const session = sessionById(get().sessions, sessionId);
  if (session === undefined) {
    return;
  }
  const projects = get().projects.filter((project) => project.workspaceId === session.workspaceId);
  const note = (message: string) => {
    get().appendTurnEvent(agentId, sessionId, {
      kind: 'error',
      runId,
      message,
      at: new Date().toISOString() as IsoDateTime,
    });
  };
  const decisionNote = (message: string) => {
    get().appendTurnEvent(agentId, sessionId, {
      kind: 'decision_note',
      runId,
      message,
      at: new Date().toISOString() as IsoDateTime,
    });
  };
  await runMaterializationBatch({
    sessionId,
    batchId: runId,
    run: async ({ budget }) => {
      for (const [requestIndex, request] of requests.entries()) {
        const project = projects.find(
          (candidate) => candidate.name.toLowerCase() === request.projectName.toLowerCase(),
        );
        if (project === undefined) {
          await get().recordSessionEvent({
            sessionId,
            kind: 'project_materialization_refused',
            payload: {
              projectName: request.projectName,
              reason: `no project named "${request.projectName}" in this workspace`,
            },
          });
          const known = projects.map((candidate) => candidate.name).join(', ');
          note(
            `materialize refused: no project named "${request.projectName}" in this workspace.${known.length > 0 ? ` Known projects: ${known}.` : ''}`,
          );
          continue;
        }
        try {
          const admitted = await admitProjectMount({
            get,
            sessionId,
            project,
            reason: request.reason,
            budget,
            agentId,
            turnRunId: runId,
          });
          if (admitted.kind === 'asked') {
            decisionNote(
              deferredMaterializeNote({
                projectName: project.name,
                isAlreadyPending: admitted.isAlreadyPending,
              }),
            );
            continue;
          }
          if (admitted.result.status !== 'created') {
            continue;
          }
          const mount = selectMountById({
            state: get(),
            sessionId,
            mountId: admitted.result.createdMountId,
          });
          if (mount === null) {
            note(`materialize failed for ${project.name}: the created mount is not available`);
            continue;
          }
          const continuation = queueMountContinuation({
            continuation: {
              operationId: `materialize:${runId}:${project.id}:${requestIndex}`,
              sessionId,
              mountId: mount.mountId,
              mountName: mount.mountName,
              branch: mount.branch,
              worktreePath: mount.worktreePath,
              origin: 'materialize',
            },
            boundMountId,
          });
          if (!continuation.queued) {
            decisionNote(mountContinuationRefusal({ refusal: continuation.refusal }));
          }
        } catch (error) {
          note(`materialize failed for ${project.name}: ${formatError(error)}`);
        }
      }
    },
  });
};

export const emitTurnNudges = async (
  set: SetFn,
  get: GetFn,
  sessionId: SessionId,
  agentId: AgentId,
  assistantText: string,
  capturedPlan: PlanWithCount | null,
): Promise<void> => {
  const session = sessionById(get().sessions, sessionId);
  if (!session) {
    return;
  }
  const agents = get().sessionPhaseRuns[sessionId] ?? [];
  const inWorkflow = hasActiveWorkflowRun({ workflowRuns: session.workflowRuns, agents });
  const isStepAgent = isWorkflowStepAgent({ agents, agentId });

  let nextNudge: SessionNudge | null = null;

  const handoff: ExtractedHandoff | null = extractHandoff(assistantText);
  if (handoff && handoff.kind !== 'auto' && !inWorkflow && !isStepAgent) {
    const id = await recordNudgeShown({
      kind: 'handoff-suggested',
      sessionId,
      context: {
        sessionId,
        agentId,
        targetKind: handoff.kind,
        reason: handoff.reason,
        planId: handoff.planId,
      },
    });
    nextNudge = {
      kind: 'handoff-suggested',
      id,
      agentId,
      targetKind: handoff.kind,
      reason: handoff.reason,
      planId: (handoff.planId as PlanId | null) ?? null,
    };
  } else if (capturedPlan && !inWorkflow) {
    const readiness = assessPlanReadiness({
      planBody: capturedPlan.bodyMd,
      assistantText,
    });
    if (readiness.ready) {
      const id = await recordNudgeShown({
        kind: 'plan-ready',
        sessionId,
        context: {
          sessionId,
          agentId,
          planId: capturedPlan.id,
        },
      });
      nextNudge = {
        kind: 'plan-ready',
        id,
        agentId,
        planId: capturedPlan.id,
        planTitle: capturedPlan.title,
      };
    }
  }

  if (nextNudge !== null) {
    set((state) => ({
      sessionNudges: { ...state.sessionNudges, [sessionId]: nextNudge },
    }));
  }
};
