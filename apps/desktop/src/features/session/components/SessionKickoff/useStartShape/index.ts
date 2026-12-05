import { useCallback, useEffect, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { AutoLevel } from '@goodboy/core/auto';
import type { ClaudePermissionMode, Session, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { selectSessionDraft } from '../../../../../store/slices/sessionDraft/selectSessionDraft';
import type { SessionDraftMount } from '../../../../../store/slices/sessionDraft/startSessionFromDraft';
import { createLatestOnly } from '../../../../../store/runtime/state-writes/latestOnly';
import { applyStartEdits } from '../../../startRun/applyStartEdits';
import { draftStartOf } from '../../../startRun/draftStartOf';
import { pickedRouteOf } from '../../../startRun/pickedRouteOf';
import { agentRoutingOfPin } from '../../../startRun/runModelPin';
import { runModelSlotOfShape } from '../../../startRun/runModelSlotOf';
import { guidanceToSendOf } from '../../../startRun/guidanceToSendOf';
import { startRoutedRun } from '../../../startRun/startRoutedRun';
import { workspaceGuidanceOf } from '../../../startRun/workspaceGuidanceOf';
import type { PromptFieldFiles } from '../../../../../shared/components/PromptField';
import { toAttachmentInputs } from '../../../../attachments/pendingAttachment';
import type { StartLimit } from '../../../../auto/startLimitOf';
import type { RunModelModel } from '../../StartRun/useRunModel';
import { useStartFromDraft } from '../useStartFromDraft';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly mount: SessionDraftMount | null;
  readonly prepare: () => StartLimit;
  readonly settleLimit: () => void;
  readonly model: Pick<RunModelModel, 'clear' | 'pinFor'>;
  readonly level: AutoLevel | null;
  readonly toolMode: ClaudePermissionMode;
  readonly files: Pick<PromptFieldFiles, 'attachments' | 'onRemove'>;
};

export type StartShapeModel = Readonly<{
  start: () => Promise<void>;
  isStarting: boolean;
  error: string | null;
}>;

const START_KEY = 'start-shape';

export const useStartShape = ({
  workspaceId,
  mount,
  prepare,
  settleLimit,
  model,
  level,
  toolMode,
  files,
}: Params): StartShapeModel => {
  const { clear: clearModel, pinFor } = model;
  const filesRef = useRef(files);
  filesRef.current = files;
  const [isStarting, setIsStarting] = useState(false);
  const patchSessionDraft = useAppStore((state) => state.patchSessionDraft);
  const error = useAppStore((state) => selectSessionDraft({ state, workspaceId }).startError);
  const setError = useCallback(
    (message: string | null) => {
      const current = selectSessionDraft({ state: useAppStore.getState(), workspaceId });
      if (current.startError === message) {
        return;
      }
      patchSessionDraft({ workspaceId, patch: { startError: message } });
    },
    [patchSessionDraft, workspaceId],
  );
  const isStartingRef = useRef(false);
  const latestRef = useRef(createLatestOnly());
  const startFromDraft = useStartFromDraft();
  const pickedShape = useAppStore((state) => selectSessionDraft({ state, workspaceId }).startShape);
  const pickedGoal = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId }).workflowGoal,
  );

  const editedRef = useRef({ workspaceId, pickedShape, pickedGoal });
  useEffect(() => {
    const previous = editedRef.current;
    editedRef.current = { workspaceId, pickedShape, pickedGoal };
    if (previous.workspaceId !== workspaceId || isStartingRef.current) {
      return;
    }
    if (previous.pickedShape !== pickedShape || previous.pickedGoal !== pickedGoal) {
      setError(null);
    }
  }, [workspaceId, pickedShape, pickedGoal, setError]);

  useEffect(() => {
    const latest = latestRef.current;
    return () => {
      latest.cancel({ key: START_KEY });
      isStartingRef.current = false;
      setIsStarting(false);
    };
  }, [workspaceId]);

  const start = useCallback(async (): Promise<void> => {
    const state = useAppStore.getState();
    const draft = selectSessionDraft({ state, workspaceId });
    const shape = draft.startShape;
    const ask = draft.workflowGoal.trim();
    const preset =
      (state.phaseTemplates[workspaceId] ?? []).find(
        (workflow) => workflow.isPreset === true && workflow.id === draft.workflowId,
      ) ?? null;
    if (shape === null || ask === '' || isStartingRef.current) {
      return;
    }
    if (shape === 'preset' && preset === null) {
      return;
    }
    const claim = latestRef.current.claim({ key: START_KEY });
    isStartingRef.current = true;
    setIsStarting(true);
    setError(null);
    try {
      const limit = shape === 'agent' ? null : prepare();
      const result = pickedRouteOf({
        shape,
        ask,
        preset,
        closeness: draft.presetCloseness,
        role: draft.agentKind,
      });
      const slot = runModelSlotOfShape({ shape, agentKind: draft.agentKind });
      const pin = shape === 'agent' ? null : pinFor({ slot });
      const routing =
        shape === 'agent'
          ? draft.agentRouting
          : pin !== null && slot.kind === 'agent'
            ? agentRoutingOfPin({ pin })
            : null;
      const staged = filesRef.current.attachments;
      const attachments = await toAttachmentInputs(staged);
      const run = async (created: Session): Promise<void> => {
        await applyStartEdits({ sessionId: created.id, mode: shape === 'agent' ? null : toolMode });
        await startRoutedRun({
          sessionId: created.id,
          result,
          attachments,
          routing,
          level: shape === 'agent' ? null : level,
          limit,
          guidance: guidanceToSendOf({
            picked: draft.guidance,
            workspace: workspaceGuidanceOf({ state, workspaceId }),
          }),
        });
      };
      await startFromDraft({
        workspaceId,
        start: draftStartOf({ picked: draft.pickedIssues, mount, ask, run }),
      });
      clearModel();
      settleLimit();
      staged.forEach((attachment) => filesRef.current.onRemove(attachment.id));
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
    clearModel,
    level,
    mount,
    pinFor,
    prepare,
    setError,
    settleLimit,
    startFromDraft,
    toolMode,
    workspaceId,
  ]);

  return { start, isStarting, error };
};
