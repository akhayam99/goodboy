import {
  brandId,
  type AgentId,
  type AttachmentInput,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { closeSavesSaid } from '../browser-lend/closeSavesSaid';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import { askBatchAfterAnswer } from './askBatchAfterAnswer';
import { askDenialEventOf } from './askDenialEventOf';
import { denialNoticeOf } from './denialNoticeOf';
import { heldDenialFiles } from './heldDenialFiles';
import { heldOnceAllowsOf } from './heldOnceAllowsOf';
import { NO_RESOLVED_ASKS } from './noResolvedAsks';
import { recordPermissionDecision } from './recordPermissionDecision';
import type { GetFn } from './types';
import { withHeldAnswers } from './withHeldAnswers';
import { permissionRowOf } from './permissionRowOf';

type Params = {
  sessionId: SessionId;
  agentId: AgentId;
  toolUseId: string;
  toolName: string;
  runId: ProviderRunId;
  reason: string;
  attachments?: ReadonlyArray<AttachmentInput>;
};

export const denyWithReason = (get: GetFn) => {
  return async ({
    sessionId,
    agentId,
    toolUseId,
    toolName,
    runId,
    reason,
    attachments = [],
  }: Params): Promise<void> => {
    const now = brandId<IsoDateTime>({ value: new Date().toISOString() });
    const trimmed = reason.trim();
    if (trimmed !== '') {
      void closeSavesSaid({ get, sessionId });
    }
    let isAnswered = false;
    const answer = () => {
      if (isAnswered) {
        return;
      }
      isAnswered = true;
      get().appendTurnEvent(
        agentId,
        sessionId,
        askDenialEventOf({ runId, toolUseId, reason: trimmed, at: now }),
      );
      void recordPermissionDecision({
        get,
        sessionId,
        agentId,
        runId,
        toolUseId,
        toolName,
        decision: 'deny',
        ruleId: null,
        decidedAt: now,
      });
    };
    if (get().agentTurnState[agentId]?.kind === 'running') {
      answer();
      heldDenialFiles.hold({ toolUseId, attachments });
      return;
    }
    const { isWaiting, held } = askBatchAfterAnswer({
      transcripts: get().transcripts,
      agentId,
      toolUseId,
    });
    if (isWaiting) {
      answer();
      heldDenialFiles.hold({ toolUseId, attachments });
      return;
    }
    const prompt = denialNoticeOf({ toolName, reason: trimmed });
    const files = [...heldDenialFiles.of({ held }), ...attachments];
    throwIfRefused({
      result: await get().sendTurn({
        sessionId,
        agentId,
        content: withHeldAnswers({ held, prompt }),
        resolvedAsks: NO_RESOLVED_ASKS,
        onStarted: answer,
        ...(files.length > 0 && { attachments: files }),
        ...permissionRowOf({ held, reason: trimmed, isNo: true }),
        ...(held.length > 0 && {
          permissionOnceAllows: heldOnceAllowsOf({ state: get(), sessionId, agentId, held }),
        }),
      }),
    });
    answer();
    heldDenialFiles.forget({ held });
  };
};
