import { childAskCallOf, isSecretPath } from '@goodboy/core/auto';
import { prefixRuleFor, toolClassOf } from '@goodboy/core/permissions';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type PermissionDecisionKind,
  type PermissionRulePattern,
  type PermissionScope,
  type SessionId,
} from '@goodboy/types';
import { toolFilePath } from '../../../features/chat/utils/toolFilePath';
import { askBatchOf } from '../../../features/permissions/askBatchOf';
import type { OpenPermissionAsk } from '../../../features/permissions/openPermissionAsksOf';
import { isCutInput } from './isCutInput';
import { recordPermissionDecision } from './recordPermissionDecision';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly toolUseId: string;
  readonly pattern: PermissionRulePattern;
  readonly scope: PermissionScope;
};

type CoverParams = {
  readonly ask: OpenPermissionAsk;
  readonly pattern: PermissionRulePattern;
  readonly decision: PermissionDecisionKind;
};

const CHAIN = /[;&|`<>\n]|\$\(/;

const isCoveredByRule = ({ ask, pattern, decision }: CoverParams): boolean => {
  const { toolName, input } = ask;
  if (isCutInput({ input })) {
    return false;
  }
  const path = toolClassOf({ toolName }) === 'read' ? toolFilePath({ input }) : null;
  if (decision === 'allow' && path !== null && isSecretPath({ path })) {
    return false;
  }
  if (pattern.argsMatcher == null) {
    return toolName === pattern.tool;
  }
  if (toolClassOf({ toolName }) === 'shell' && CHAIN.test(childAskCallOf({ toolName, input }))) {
    return false;
  }
  const { pattern: own, isSavable } = prefixRuleFor({ toolName, input });
  if (decision === 'allow' && !isSavable) {
    return false;
  }
  return own.tool === pattern.tool && own.argsMatcher === pattern.argsMatcher;
};

export const answerCoveredAsks = ({
  get,
  sessionId,
  agentId,
  toolUseId,
  pattern,
  scope,
}: Params): void => {
  const decision: PermissionDecisionKind = scope === 'deny' ? 'deny' : 'allow';
  const at = brandId<IsoDateTime>({ value: new Date().toISOString() });
  const { open } = askBatchOf({ events: get().transcripts[agentId] ?? [] });
  for (const ask of open) {
    if (ask.toolUseId === toolUseId || !isCoveredByRule({ ask, pattern, decision })) {
      continue;
    }
    get().appendTurnEvent(agentId, sessionId, {
      kind: 'permission_decision',
      runId: ask.runId,
      toolUseId: ask.toolUseId,
      decision,
      scope,
      ruleId: null,
      decidedBy: 'user',
      at,
    });
    void recordPermissionDecision({
      get,
      sessionId,
      agentId,
      runId: ask.runId,
      toolUseId: ask.toolUseId,
      toolName: ask.toolName,
      decision,
      ruleId: null,
      decidedAt: at,
    });
  }
};
