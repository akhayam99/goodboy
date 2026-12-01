import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { AutoLevel } from '@goodboy/core/auto';
import type {
  ClaudePermissionMode,
  MountId,
  Session,
  SessionId,
  Workflow,
  WorkflowAutonomy,
  WorkspaceId,
} from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { selectSessionDraft } from '../../../../../store/slices/sessionDraft/selectSessionDraft';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { createLatestOnly } from '../../../../../store/runtime/state-writes/latestOnly';
import { agentKindPalette, visibleAgentKinds, type AgentKind } from '../../../agent-kind';
import { useStartFromDraft } from '../../SessionKickoff/useStartFromDraft';
import { roleRunOf } from '../../../startRun/roleRunOf';
import { AUTO_RUN_AS, runAsRouteOf, type RunAs } from '../../../startRun/runAsOf';
import { RUN_ROUTE_COPY } from '../../../startRun/runRouteCopy';
import type { RunRouteFacts, RunRouteResult } from '../../../startRun/runRouteOf';
import { usePromptFiles } from '../../../../../shared/hooks/usePromptFiles';
import { toAttachmentInputs } from '../../../../attachments/pendingAttachment';
import { applyStartEdits } from '../../../startRun/applyStartEdits';
import { runAutonomyOf } from '../../../../workflows/runAutonomy';
import { guidanceToSendOf } from '../../../startRun/guidanceToSendOf';
import { startRoutedRun } from '../../../startRun/startRoutedRun';
import { suggestedWorkflowOf } from '../../../startRun/suggestedWorkflowOf';
import { workspaceGuidanceOf } from '../../../startRun/workspaceGuidanceOf';
import type { StartLimit } from '../../../../auto/startLimitOf';
import {
  agentRoutingOfPin,
  orchestratorRoutingOfPin,
  type RunModelPin,
} from '../../../startRun/runModelPin';
import {
  AUTO_AGENT_SLOT,
  runModelSlotOf,
  type RunModelSlot,
} from '../../../startRun/runModelSlotOf';
import { useAutoLevel } from '../../../../../shared/hooks/useAutoLevel';
import { useRunModel, type RunModelModel } from '../useRunModel';
import type { IssueCandidate } from '../../../../integrations/fetchIssueCandidates';
import type { SessionDraftMount } from '../../../../../store/slices/sessionDraft/startSessionFromDraft';
import { startRunMountIdOf } from '../../../startRun/startRunMountIdOf';
import { askWithFileOf } from '../../../startRun/askWithFileOf';
import { draftStartOf } from '../../../startRun/draftStartOf';
import type { StartRunFile } from '../../../startRun/startRunFileOf';
import type { StartRunSources } from '../../../startRun/startRunSources';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly prepare: () => StartLimit;
  readonly settleLimit: () => void;
  readonly mount?: SessionDraftMount | null;
  readonly role?: AgentKind | null;
  readonly seedText?: string;
  readonly seedMountId?: MountId | null;
  readonly startRunAs?: RunAs;
  readonly sources?: StartRunSources | null;
  readonly onStarted?: () => void;
  readonly onLaunched?: () => void;
};

export type StartRunModel = Readonly<{
  text: string;
  setText: (text: string) => void;
  discard: () => void;
  file: StartRunFile | null;
  setFile: (file: StartRunFile | null) => void;
  mountId: MountId | null;
  setMountId: (mountId: MountId | null) => void;
  start: () => Promise<void>;
  isStarting: boolean;
  error: string | null;
  runAs: RunAs;
  setRunAs: (runAs: RunAs) => void;
  route: RunRouteResult;
  suggestion: Workflow | null;
  level: AutoLevel;
  workspaceLevel: AutoLevel;
  pickedLevel: AutoLevel | null;
  setLevel: (level: AutoLevel) => void;
  autonomy: WorkflowAutonomy;
  setAutonomy: (autonomy: WorkflowAutonomy) => void;
  edits: ClaudePermissionMode | null;
  setEdits: (edits: ClaudePermissionMode) => void;
  guidance: string | null;
  setGuidance: (guidance: string | null) => void;
  model: RunModelModel;
  presets: ReadonlyArray<Workflow>;
  files: ReturnType<typeof usePromptFiles>['files'];
  filesNotice: string | null;
}>;

const NO_WORKFLOWS: ReadonlyArray<Workflow> = [];

const NO_ISSUES: ReadonlyArray<IssueCandidate> = [];

const DRAFT_KEY = 'draft';

type AskedParams = {
  readonly asked: string;
};

type FactsParams = {
  readonly text: string;
  readonly session: Session | null;
  readonly fileCount: number;
  readonly hasPickedTask: boolean;
  readonly presets: ReadonlyArray<Workflow>;
  readonly sources: StartRunSources | null;
};

type MountCountParams = {
  readonly sessionId: SessionId | null;
  readonly sources: StartRunSources | null;
};

const mountCountOf = ({ sessionId, sources }: MountCountParams): number => {
  if (sources !== null) {
    return 1;
  }
  return sessionId === null
    ? 0
    : (useAppStore.getState().sessionProjectMounts?.[sessionId] ?? []).length;
};

const factsOf = ({
  text,
  session,
  fileCount,
  hasPickedTask,
  presets,
  sources,
}: FactsParams): RunRouteFacts => {
  const state = useAppStore.getState();
  const sessionId = session?.id ?? null;
  const lastPresetRun = [...(session?.workflowRuns ?? [])]
    .reverse()
    .find((run) => run.executionMode !== 'dynamic');
  const pr = sessionId === null ? null : (state.sessionGithub[sessionId]?.pr ?? null);
  return {
    text,
    presets,
    roles: visibleAgentKinds()
      .filter((kind) => kind !== 'auto')
      .map((kind) => ({ kind, label: agentKindPalette({ kind }).label })),
    lastPresetId: lastPresetRun?.workflowId ?? null,
    hasTask:
      hasPickedTask ||
      (sessionId !== null && (state.sessionExternalTasks[sessionId] ?? EMPTY_ARRAY).length > 0),
    mountCount: mountCountOf({ sessionId, sources }),
    pullRequest:
      pr === null || pr.state !== 'open'
        ? null
        : {
            number: pr.number,
            isFailing: pr.checks === 'failure',
            hasComments: pr.reviewDecision === 'changes_requested',
          },
    fileCount,
  };
};

type PinnedParams = {
  readonly result: RunRouteResult;
  readonly pin: RunModelPin | null;
};

const pinnedRoutingOf = ({ result, pin }: PinnedParams) => {
  if (pin === null) {
    return {};
  }
  return result.route.shape === 'plan'
    ? { orchestratorRouting: orchestratorRoutingOfPin({ pin }) }
    : { routing: agentRoutingOfPin({ pin }) };
};

export const useStartRun = ({
  workspaceId,
  sessionId,
  prepare,
  settleLimit,
  mount = null,
  role = null,
  seedText = '',
  seedMountId = null,
  startRunAs = AUTO_RUN_AS,
  sources = null,
  onStarted,
  onLaunched,
}: Params): StartRunModel => {
  const [localText, setLocalText] = useState(seedText);
  const seedRef = useRef({ text: seedText, mountId: seedMountId, runAs: startRunAs });
  seedRef.current = { text: seedText, mountId: seedMountId, runAs: startRunAs };
  const draftText = useAppStore((state) =>
    sessionId === null ? selectSessionDraft({ state, workspaceId }).workflowGoal : '',
  );
  const patchSessionDraft = useAppStore((state) => state.patchSessionDraft);
  const text = sessionId === null ? draftText : localText;
  const setText = useCallback(
    (next: string): void => {
      if (sessionId === null) {
        patchSessionDraft({ workspaceId, patch: { workflowGoal: next } });
        return;
      }
      setLocalText(next);
    },
    [patchSessionDraft, sessionId, workspaceId],
  );
  const discardSessionDraft = useAppStore((state) => state.discardSessionDraft);
  const discard = useCallback((): void => {
    if (sessionId === null) {
      discardSessionDraft({ workspaceId });
      return;
    }
    setLocalText('');
  }, [discardSessionDraft, sessionId, workspaceId]);
  const [file, setFile] = useState<StartRunFile | null>(null);
  const [mountId, setMountId] = useState<MountId | null>(seedMountId);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runAs, setRunAs] = useState<RunAs>(startRunAs);
  const [pickedLevel, setPickedLevel] = useState<AutoLevel | null>(null);
  const [pickedAutonomy, setPickedAutonomy] = useState<WorkflowAutonomy | null>(null);
  const [pickedEdits, setPickedEdits] = useState<ClaudePermissionMode | null>(null);
  const [pickedGuidance, setPickedGuidance] = useState<string | null>(null);
  const draftAutonomy = useAppStore((state) =>
    sessionId === null ? selectSessionDraft({ state, workspaceId }).autonomy : null,
  );
  const draftEdits = useAppStore((state) =>
    sessionId === null ? selectSessionDraft({ state, workspaceId }).permissionMode : null,
  );
  const draftGuidance = useAppStore((state) =>
    sessionId === null ? selectSessionDraft({ state, workspaceId }).guidance : null,
  );
  const autonomyPick = sessionId === null ? draftAutonomy : pickedAutonomy;
  const guidancePick = sessionId === null ? draftGuidance : pickedGuidance;
  const edits = sessionId === null ? draftEdits : pickedEdits;
  const setAutonomy = useCallback(
    (next: WorkflowAutonomy): void => {
      if (sessionId === null) {
        patchSessionDraft({ workspaceId, patch: { autonomy: next } });
        return;
      }
      setPickedAutonomy(next);
    },
    [patchSessionDraft, sessionId, workspaceId],
  );
  const setEdits = useCallback(
    (next: ClaudePermissionMode): void => {
      if (sessionId === null) {
        patchSessionDraft({ workspaceId, patch: { permissionMode: next } });
        return;
      }
      setPickedEdits(next);
    },
    [patchSessionDraft, sessionId, workspaceId],
  );
  const setGuidance = useCallback(
    (next: string | null): void => {
      if (sessionId === null) {
        patchSessionDraft({ workspaceId, patch: { guidance: next } });
        return;
      }
      setPickedGuidance(next);
    },
    [patchSessionDraft, sessionId, workspaceId],
  );
  const { level: appliedLevel, workspaceLevel } = useAutoLevel({ workspaceId, sessionId });
  const promptFiles = usePromptFiles({ note: RUN_ROUTE_COPY.attachFiles, isEnabled: !isStarting });
  const { attachments: stagedFiles, setAttachments: setStagedFiles } = promptFiles;
  const clearFilesRef = useRef(promptFiles.clear);
  clearFilesRef.current = promptFiles.clear;
  const templates = useAppStore((state) => state.phaseTemplates[workspaceId]);
  const sessionRow = useAppStore((state) =>
    sessionId === null ? null : (sessionById(state.sessions, sessionId) ?? null),
  );
  const pickedCount = useAppStore((state) =>
    sessionId === null ? selectSessionDraft({ state, workspaceId }).pickedIssues.length : 0,
  );
  const presets = useMemo(
    () => (templates ?? NO_WORKFLOWS).filter((workflow) => workflow.isPreset === true),
    [templates],
  );
  const { route, suggestion } = useMemo(() => {
    const asked = text.trim();
    if (role !== null) {
      return { route: roleRunOf({ text: asked, role }), suggestion: null };
    }
    const facts = factsOf({
      text: asked,
      session: sessionRow,
      fileCount: file === null ? 0 : 1,
      hasPickedTask: pickedCount > 0,
      presets,
      sources,
    });
    const result = runAsRouteOf({ runAs, facts });
    return { route: result, suggestion: suggestedWorkflowOf({ facts, result }) };
  }, [file, pickedCount, presets, role, runAs, sessionRow, sources, text]);
  const slot = useMemo(
    (): RunModelSlot => (role === null ? runModelSlotOf({ result: route }) : AUTO_AGENT_SLOT),
    [role, route],
  );
  const model = useRunModel({ workspaceId, sessionId, slot });
  const { clear: clearModel, pinFor } = model;
  const isStartingRef = useRef(false);
  const startFromDraft = useStartFromDraft();
  const latestRef = useRef(createLatestOnly());

  useEffect(() => {
    const latest = latestRef.current;
    const seed = seedRef;
    return () => {
      latest.cancel({ key: DRAFT_KEY });
      isStartingRef.current = false;
      setLocalText(seed.current.text);
      setFile(null);
      setMountId(seed.current.mountId);
      setRunAs(seed.current.runAs);
      setPickedLevel(null);
      setPickedAutonomy(null);
      setPickedEdits(null);
      setPickedGuidance(null);
      clearModel();
      clearFilesRef.current();
      setError(null);
      setIsStarting(false);
    };
  }, [clearModel, sessionId, workspaceId]);

  const clearAsked = useCallback(
    ({ asked }: AskedParams) => {
      if (sessionId !== null) {
        setLocalText((current) => (current.trim() === asked ? '' : current));
        return;
      }
      const drafts = useAppStore.getState().sessionDrafts;
      if (drafts[workspaceId]?.workflowGoal.trim() === asked) {
        patchSessionDraft({ workspaceId, patch: { workflowGoal: '' } });
      }
    },
    [patchSessionDraft, sessionId, workspaceId],
  );

  const start = useCallback(async (): Promise<void> => {
    const asked = text.trim();
    if (asked === '' || isStartingRef.current) {
      return;
    }
    const claim = latestRef.current.claim({ key: DRAFT_KEY });
    isStartingRef.current = true;
    setIsStarting(true);
    setError(null);
    try {
      const limit = prepare();
      const session =
        sessionId === null
          ? null
          : (sessionById(useAppStore.getState().sessions, sessionId) ?? null);
      const picked =
        sessionId === null
          ? selectSessionDraft({ state: useAppStore.getState(), workspaceId }).pickedIssues
          : NO_ISSUES;
      const state = useAppStore.getState();
      const routed =
        role === null
          ? runAsRouteOf({
              runAs,
              facts: factsOf({
                text: asked,
                session,
                fileCount: file === null ? 0 : 1,
                hasPickedTask: picked.length > 0,
                presets: (state.phaseTemplates[workspaceId] ?? NO_WORKFLOWS).filter(
                  (workflow) => workflow.isPreset === true,
                ),
                sources,
              }),
            })
          : roleRunOf({ text: asked, role });
      const staged = stagedFiles;
      const attachments = await toAttachmentInputs(staged);
      const fileAsk =
        file === null
          ? routed.ask
          : askWithFileOf({
              ask: routed.ask,
              relPath: file.relPath,
              absolutePath: file.absolutePath,
            });
      const result = { ...routed, ask: fileAsk };
      const branchMountId =
        sessionId === null
          ? null
          : startRunMountIdOf({
              mounts: state.sessionMounts[sessionId] ?? EMPTY_ARRAY,
              mountId,
            });
      if (sessionId !== null && mountId !== null && branchMountId === null) {
        throw new Error('This branch is no longer part of the session');
      }
      const pin: RunModelPin | null =
        role === null ? pinFor({ slot: runModelSlotOf({ result }) }) : null;
      const pinned = pinnedRoutingOf({ result, pin });
      const editsNow =
        sessionId === null
          ? selectSessionDraft({ state, workspaceId }).permissionMode
          : pickedEdits;
      const guidanceNow = guidanceToSendOf({
        picked:
          sessionId === null ? selectSessionDraft({ state, workspaceId }).guidance : pickedGuidance,
        workspace: workspaceGuidanceOf({ state, workspaceId }),
      });
      const autonomyNow =
        result.route.shape === 'plan' && autonomyPick !== null ? autonomyPick : null;
      const run = async (created: Session): Promise<void> => {
        await applyStartEdits({ sessionId: created.id, mode: editsNow });
        await startRoutedRun({
          sessionId: created.id,
          result,
          attachments,
          level: pickedLevel,
          autonomy: autonomyNow,
          limit,
          ...(guidanceNow !== null && { guidance: guidanceNow }),
          ...pinned,
        });
      };
      await (sessionId === null
        ? startFromDraft({
            workspaceId,
            start: draftStartOf({ picked, mount, ask: result.ask, run }),
          })
        : applyStartEdits({ sessionId, mode: editsNow }).then(() =>
            startRoutedRun({
              sessionId,
              result,
              attachments,
              level: pickedLevel,
              autonomy: autonomyNow,
              limit,
              ...(guidanceNow !== null && { guidance: guidanceNow }),
              ...pinned,
              mountId: branchMountId,
              ...(sources !== null && {
                sourceThreadIds: sources.threadIds,
                sourceMountId: sources.mountId,
                findings: sources.quote,
              }),
            }),
          ));
      onLaunched?.();
      if (claim.isCurrent()) {
        clearAsked({ asked });
        setFile((current) => (current === file ? null : current));
        setMountId((current) => (current === mountId ? null : current));
        setRunAs(seedRef.current.runAs);
        setPickedLevel(null);
        setPickedAutonomy(null);
        setPickedEdits(null);
        setPickedGuidance(null);
        clearModel();
        settleLimit();
        setStagedFiles((current) => (current === staged ? [] : current));
        onStarted?.();
      }
    } catch (cause) {
      if (claim.isCurrent()) {
        setError(formatError(cause));
      }
    } finally {
      if (claim.isCurrent()) {
        isStartingRef.current = false;
        setIsStarting(false);
      }
    }
  }, [
    clearAsked,
    autonomyPick,
    mountId,
    clearModel,
    file,
    mount,
    onLaunched,
    onStarted,
    pickedLevel,
    pickedEdits,
    pickedGuidance,
    pinFor,
    prepare,
    role,
    runAs,
    sessionId,
    settleLimit,
    setStagedFiles,
    sources,
    stagedFiles,
    startFromDraft,
    text,
    workspaceId,
  ]);

  return {
    text,
    setText,
    discard,
    file,
    setFile,
    mountId,
    setMountId,
    start,
    isStarting,
    error,
    runAs,
    setRunAs,
    route,
    suggestion,
    level: pickedLevel ?? appliedLevel,
    workspaceLevel,
    pickedLevel,
    setLevel: setPickedLevel,
    autonomy: runAutonomyOf({
      autoRun: sessionRow?.autoRun ?? false,
      ...(autonomyPick !== null && { autonomy: autonomyPick }),
    }).key,
    setAutonomy,
    edits,
    setEdits,
    guidance: guidancePick,
    setGuidance,
    model,
    presets,
    files: promptFiles.files,
    filesNotice: promptFiles.notice,
  };
};
