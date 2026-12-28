import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { AutoLevel } from '@goodboy/core/auto';
import type {
  ClaudePermissionMode,
  MountId,
  Session,
  SessionId,
  Workflow,
  WorkflowId,
  WorkspaceId,
} from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { selectSessionDraft } from '../../../../../store/slices/sessionDraft/selectSessionDraft';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { createLatestOnly } from '../../../../../store/runtime/state-writes/latestOnly';
import { useStartFromDraft } from '../../SessionKickoff/useStartFromDraft';
import { AUTO_RUN_AS, runAsRouteOf, type RunAs } from '../../../startRun/runAsOf';
import { RUN_ROUTE_COPY } from '../../../startRun/runRouteCopy';
import type { RunRouteFacts, RunRouteResult } from '../../../startRun/runRouteOf';
import { usePromptFiles } from '../../../../../shared/hooks/usePromptFiles';
import { toAttachmentInputs } from '../../../../attachments/pendingAttachment';
import { holdSessionMode } from '../../../startRun/holdSessionMode';
import { guidanceToSendOf } from '../../../startRun/guidanceToSendOf';
import { startRoutedRun } from '../../../startRun/startRoutedRun';
import { suggestedWorkflowOf } from '../../../startRun/suggestedWorkflowOf';
import { workspaceInstructionsOf } from '../../../../../shared/utils/workspaceInstructionsOf';
import type { StartLimit } from '../../../../auto/startLimitOf';
import { agentRoutingOfPin, type RunModelPin } from '../../../startRun/runModelPin';
import { AUTO_AGENT_SLOT } from '../../../startRun/runModelSlotOf';
import { useAutoLevel } from '../../../../../shared/hooks/useAutoLevel';
import { useRunModel, type RunModelModel } from '../useRunModel';
import type { IssueCandidate } from '../../../../integrations/fetchIssueCandidates';
import type { SessionDraftMount } from '../../../../../store/slices/sessionDraft/startSessionFromDraft';
import { startRunMountIdOf } from '../../../startRun/startRunMountIdOf';
import { askWithFileOf } from '../../../startRun/askWithFileOf';
import { draftStartOf } from '../../../startRun/draftStartOf';
import type { StartRunFile } from '../../../startRun/startRunFileOf';
import type { StartRunSources } from '../../../startRun/startRunSources';
import { mergeOutsideTexts } from '../../../../../store/runtime/outsideText/mergeOutsideTexts';
import type { OutsideText } from '../../../../../store/runtime/outsideText/types';

export type UseStartRunParams = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly prepare: () => StartLimit;
  readonly settleLimit: () => void;
  readonly mount?: SessionDraftMount | null;
  readonly seedText?: string;
  readonly seedMountId?: MountId | null;
  readonly startRunAs?: RunAs;
  readonly sources?: StartRunSources | null;
  readonly mode?: ClaudePermissionMode | null;
  readonly shouldKeepOtherText?: boolean;
  readonly onStarted?: () => void;
  readonly onLaunched?: () => void;
};

type TakeWorkflowParams = {
  readonly workflowId: WorkflowId;
};

type AddOutsideParams = {
  readonly texts: ReadonlyArray<OutsideText>;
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
  takeWorkflow: (params: TakeWorkflowParams) => void;
  addOutsideTexts: (params: AddOutsideParams) => void;
  route: RunRouteResult;
  suggestion: Workflow | null;
  level: AutoLevel;
  workspaceLevel: AutoLevel;
  pickedLevel: AutoLevel | null;
  setLevel: (level: AutoLevel) => void;
  guidance: string | null;
  setGuidance: (guidance: string | null) => void;
  model: RunModelModel;
  presets: ReadonlyArray<Workflow>;
  files: ReturnType<typeof usePromptFiles>['files'];
  filesNotice: string | null;
}>;

const NO_WORKFLOWS: ReadonlyArray<Workflow> = [];

const NO_ISSUES: ReadonlyArray<IssueCandidate> = [];

const NO_TEXTS: ReadonlyArray<OutsideText> = [];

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
  readonly pin: RunModelPin | null;
};

const pinnedRoutingOf = ({ pin }: PinnedParams) =>
  pin === null ? {} : { routing: agentRoutingOfPin({ pin }) };

export const useStartRun = ({
  workspaceId,
  sessionId,
  prepare,
  settleLimit,
  mount = null,
  seedText = '',
  seedMountId = null,
  startRunAs = AUTO_RUN_AS,
  sources = null,
  mode = null,
  shouldKeepOtherText = false,
  onStarted,
  onLaunched,
}: UseStartRunParams): StartRunModel => {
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
  const [outsideTexts, setOutsideTexts] = useState(NO_TEXTS);
  const addOutsideTexts = useCallback(({ texts }: AddOutsideParams): void => {
    if (texts.length > 0) {
      setOutsideTexts((current) => mergeOutsideTexts({ texts: [...current, ...texts] }));
    }
  }, []);
  const [file, setFile] = useState<StartRunFile | null>(null);
  const [mountId, setMountId] = useState<MountId | null>(seedMountId);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runAs, setRunAs] = useState<RunAs>(startRunAs);
  const [pickedLevel, setPickedLevel] = useState<AutoLevel | null>(null);
  const [pickedGuidance, setPickedGuidance] = useState<string | null>(null);
  const draftGuidance = useAppStore((state) =>
    sessionId === null ? selectSessionDraft({ state, workspaceId }).guidance : null,
  );
  const guidancePick = sessionId === null ? draftGuidance : pickedGuidance;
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
  const takeWorkflow = useCallback(
    ({ workflowId }: TakeWorkflowParams): void => {
      const isKnown = (useAppStore.getState().phaseTemplates[workspaceId] ?? NO_WORKFLOWS).some(
        (workflow) => workflow.isPreset === true && workflow.id === workflowId,
      );
      if (isKnown) {
        setRunAs({ kind: 'preset', presetId: workflowId, closeness: 'follow' });
      }
    },
    [workspaceId],
  );
  const { route, suggestion } = useMemo(() => {
    const asked = text.trim();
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
  }, [file, pickedCount, presets, runAs, sessionRow, sources, text]);
  const model = useRunModel({ workspaceId, sessionId, slot: AUTO_AGENT_SLOT });
  const { clear: clearModel, pinFor } = model;
  const isStartingRef = useRef(false);
  const startFromDraft = useStartFromDraft();
  const latestRef = useRef(createLatestOnly());

  const targetRef = useRef({ sessionId, workspaceId });

  useEffect(() => {
    const latest = latestRef.current;
    return () => {
      latest.cancel({ key: DRAFT_KEY });
      isStartingRef.current = false;
      setIsStarting(false);
    };
  }, [sessionId, workspaceId]);

  useEffect(() => {
    const target = targetRef.current;
    if (target.sessionId === sessionId && target.workspaceId === workspaceId) {
      return;
    }
    targetRef.current = { sessionId, workspaceId };
    setLocalText(seedRef.current.text);
    setOutsideTexts(NO_TEXTS);
    setFile(null);
    setMountId(seedRef.current.mountId);
    setRunAs(seedRef.current.runAs);
    setPickedLevel(null);
    setPickedGuidance(null);
    clearModel();
    clearFilesRef.current();
    setError(null);
    setIsStarting(false);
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
      const routed = runAsRouteOf({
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
      });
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
      const pin: RunModelPin | null = pinFor({ slot: AUTO_AGENT_SLOT });
      const pinned = pinnedRoutingOf({ pin });
      const guidanceNow = guidanceToSendOf({
        picked:
          sessionId === null ? selectSessionDraft({ state, workspaceId }).guidance : pickedGuidance,
        workspace: workspaceInstructionsOf({ state, workspaceId }),
      });
      const run = async (created: Session): Promise<void> => {
        await holdSessionMode({ session: created, mode });
        await startRoutedRun({
          sessionId: created.id,
          result,
          attachments,
          level: pickedLevel,
          limit,
          ...(guidanceNow !== null && { guidance: guidanceNow }),
          ...pinned,
        });
      };
      await (sessionId === null
        ? startFromDraft({
            workspaceId,
            start: draftStartOf({ picked, mount, ask: result.ask, run }),
            ...(shouldKeepOtherText && { shouldKeepOtherText }),
          })
        : startRoutedRun({
            sessionId,
            result,
            attachments,
            level: pickedLevel,
            limit,
            ...(guidanceNow !== null && { guidance: guidanceNow }),
            ...pinned,
            mountId: branchMountId,
            outsideTexts,
            ...(sources !== null && {
              sourceThreadIds: sources.threadIds,
              sourceMountId: sources.mountId,
              findings: sources.quote,
              outsideTexts: [...outsideTexts, ...(sources.outsideTexts ?? [])],
            }),
          }));
      onLaunched?.();
      if (claim.isCurrent()) {
        clearAsked({ asked });
        setOutsideTexts((current) => (current === outsideTexts ? NO_TEXTS : current));
        setFile((current) => (current === file ? null : current));
        setMountId((current) => (current === mountId ? null : current));
        setRunAs(seedRef.current.runAs);
        setPickedLevel(null);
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
    mountId,
    clearModel,
    file,
    mode,
    mount,
    onLaunched,
    onStarted,
    outsideTexts,
    pickedLevel,
    pickedGuidance,
    pinFor,
    prepare,
    runAs,
    sessionId,
    settleLimit,
    setStagedFiles,
    sources,
    stagedFiles,
    shouldKeepOtherText,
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
    takeWorkflow,
    addOutsideTexts,
    route,
    suggestion,
    level: pickedLevel ?? appliedLevel,
    workspaceLevel,
    pickedLevel,
    setLevel: setPickedLevel,
    guidance: guidancePick,
    setGuidance,
    model,
    presets,
    files: promptFiles.files,
    filesNotice: promptFiles.notice,
  };
};
