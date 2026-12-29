import type {
  AgentId,
  PermissionRulePattern,
  PermissionRuleId,
  PermissionRuleScope,
  ProviderRunId,
  SessionId,
} from '@goodboy/types';
import { answerCoveredAsks } from './answerCoveredAsks';
import { askBatchAfterAnswer } from './askBatchAfterAnswer';
import { askedCallOf } from './askedCallOf';
import { isCutInput } from './isCutInput';
import type { GetFn } from './types';

type Params = {
  sessionId: SessionId;
  agentId: AgentId;
  toolUseId: string;
  toolName: string;
  runId: ProviderRunId;
  scope: Extract<PermissionRuleScope, 'session' | 'workspace' | 'global'>;
  pattern: PermissionRulePattern;
};

type Deps = {
  readonly get: GetFn;
};

export const allowWithRule = ({ get }: Deps) => {
  return async ({
    sessionId,
    agentId,
    toolUseId,
    toolName,
    runId,
    scope,
    pattern,
  }: Params): Promise<PermissionRuleId | null> => {
    const asked = askedCallOf({ events: get().transcripts[agentId] ?? [], toolUseId });
    if (asked !== null && isCutInput({ input: asked.input })) {
      throw new Error("Goodboy kept only a part of this request, so you can't allow it.");
    }
    const ruleId = await get().resolvePermissionRequest({
      sessionId,
      agentId,
      toolUseId,
      toolName,
      runId,
      scope,
      pattern,
    });
    answerCoveredAsks({ get, sessionId, agentId, toolUseId, pattern, scope });
    const { isWaiting } = askBatchAfterAnswer({
      transcripts: get().transcripts,
      agentId,
      toolUseId,
    });
    if (isWaiting) {
      return ruleId;
    }
    await get().retryBlockedTool({ sessionId, agentId, toolName, toolUseId });
    return ruleId;
  };
};
