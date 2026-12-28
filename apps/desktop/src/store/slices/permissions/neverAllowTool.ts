import { permissionRowOf } from './permissionRowOf';
import type { AgentId, PermissionRulePattern, ProviderRunId, SessionId } from '@goodboy/types';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import { answerCoveredAsks } from './answerCoveredAsks';
import { askBatchAfterAnswer } from './askBatchAfterAnswer';
import { denialNoticeOf } from './denialNoticeOf';
import { heldDenialFiles } from './heldDenialFiles';
import { heldOnceAllowsOf } from './heldOnceAllowsOf';
import { NO_RESOLVED_ASKS } from './noResolvedAsks';
import type { GetFn } from './types';
import { withHeldAnswers } from './withHeldAnswers';

type Params = {
  sessionId: SessionId;
  agentId: AgentId;
  toolUseId: string;
  toolName: string;
  runId: ProviderRunId;
  pattern: PermissionRulePattern;
};

type Deps = {
  readonly get: GetFn;
};

export const neverAllowTool = ({ get }: Deps) => {
  return async ({
    sessionId,
    agentId,
    toolUseId,
    toolName,
    runId,
    pattern,
  }: Params): Promise<void> => {
    await get().resolvePermissionRequest({
      sessionId,
      agentId,
      toolUseId,
      toolName,
      runId,
      scope: 'deny',
      pattern,
    });
    answerCoveredAsks({ get, sessionId, agentId, toolUseId, pattern, scope: 'deny' });
    const { isWaiting, held } = askBatchAfterAnswer({
      transcripts: get().transcripts,
      agentId,
      toolUseId,
    });
    if (isWaiting) {
      return;
    }
    if (held.length === 0) {
      await get().drainAgentQueue({ sessionId, agentId });
      return;
    }
    const files = heldDenialFiles.of({ held });
    throwIfRefused({
      result: await get().sendTurn({
        sessionId,
        agentId,
        content: withHeldAnswers({ held, prompt: denialNoticeOf({ toolName, reason: '' }) }),
        permissionOnceAllows: heldOnceAllowsOf({ state: get(), sessionId, agentId, held }),
        resolvedAsks: NO_RESOLVED_ASKS,
        ...(files.length > 0 && { attachments: files }),
        ...permissionRowOf({ held, isNo: true }),
      }),
    });
    heldDenialFiles.forget({ held });
  };
};
