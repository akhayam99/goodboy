import type { BrowserStepFacts } from './browser-step';
import type { AgentId, IsoDateTime, PermissionRuleId, ProviderRunId, SessionId } from './ids';
import type { MessageAttachment } from './message';
import type { PermissionScope } from './permission';
import type { ProviderId } from './provider-registry';

export type RequestUsage = {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedInputTokens: number;
  readonly cacheCreationInputTokens: number;
  readonly longCacheWriteInputTokens?: number;
};

export type ProviderUsage = {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedInputTokens: number;
  readonly cacheCreationInputTokens?: number;
  readonly longCacheWriteInputTokens?: number;
  readonly contextTokens?: number;
  readonly largeRequests?: ReadonlyArray<RequestUsage>;
  readonly premiumRequests?: number;
  readonly nanoAiu?: number;
  readonly sessionPremiumRequests?: number;
  readonly sessionNanoAiu?: number;
  readonly estimatedCostUsd: number;
};

export type StoppedProcess = {
  readonly pid: number;
  readonly name: string;
  readonly port: number | null;
};

export type LeadEditFile = {
  readonly path: string;
  readonly added: number;
  readonly removed: number;
};

export type UserTurnSentVia = 'queued' | 'interrupt';

export type TurnEvent =
  | {
      kind: 'user_text';
      runId: ProviderRunId;
      text: string;
      attachments?: ReadonlyArray<MessageAttachment>;
      provider?: ProviderId;
      model?: string;
      handoffId?: AgentId;
      sentVia?: UserTurnSentVia;
      deliveryId?: string;
      deliveredBy?: 'auto';
      outboxIds?: ReadonlyArray<string>;
      at: IsoDateTime;
    }
  | {
      kind: 'operator_text';
      runId: ProviderRunId;
      text: string;
      attachments?: ReadonlyArray<MessageAttachment>;
      outboxId?: string;
      at: IsoDateTime;
    }
  | {
      kind: 'assistant_text';
      runId: ProviderRunId;
      delta: string;
      at: IsoDateTime;
      isPartial?: boolean;
    }
  | {
      kind: 'tool_call_start';
      runId: ProviderRunId;
      toolUseId: string;
      toolName: string;
      input: unknown;
      at: IsoDateTime;
    }
  | {
      kind: 'tool_call_end';
      runId: ProviderRunId;
      toolUseId: string;
      output: unknown;
      isError: boolean;
      at: IsoDateTime;
    }
  | {
      kind: 'file_edit';
      runId: ProviderRunId;
      path: string;
      editType: 'create' | 'modify' | 'delete';
      at: IsoDateTime;
    }
  | { kind: 'usage'; runId: ProviderRunId; usage: ProviderUsage; at: IsoDateTime }
  | {
      kind: 'error';
      runId: ProviderRunId;
      message: string;
      retryable?: boolean;
      mountId?: string;
      at: IsoDateTime;
    }
  | {
      kind: 'decision_note';
      runId: ProviderRunId;
      message: string;
      memory?: 'shortened' | 'moved' | 'renewed';
      at: IsoDateTime;
    }
  | {
      kind: 'lead_edit';
      runId: ProviderRunId;
      state: 'applied' | 'undone' | 'pushed';
      sha: string;
      parentSha: string;
      mountId: string;
      worktreePath: string;
      branch: string;
      summary: string;
      files: ReadonlyArray<LeadEditFile>;
      at: IsoDateTime;
    }
  | {
      kind: 'artifact_capture_failed';
      runId: ProviderRunId;
      code: string;
      message: string;
      at: IsoDateTime;
    }
  | {
      kind: 'processes_stopped';
      runId: ProviderRunId;
      stopped: ReadonlyArray<StoppedProcess>;
      at: IsoDateTime;
    }
  | (BrowserStepFacts & {
      kind: 'browser_step';
      runId: ProviderRunId | null;
      at: IsoDateTime;
    })
  | { kind: 'done'; runId: ProviderRunId; at: IsoDateTime }
  | {
      kind: 'provider_session_init';
      runId: ProviderRunId;
      providerSessionId: string;
      provider?: ProviderId;
      at: IsoDateTime;
    }
  | {
      kind: 'skill_invocation';
      runId: ProviderRunId;
      skillName: string;
      args: ReadonlyArray<string>;
      at: IsoDateTime;
    }
  | {
      kind: 'step_transition';
      runId: ProviderRunId;
      fromStep: { ordinal: number; name: string };
      toStep: { ordinal: number; name: string };
      carryForwardContext: string;
      sessionId?: SessionId;
      fromAgentId?: AgentId;
      degraded?: true;
      durationMs?: number;
      at: IsoDateTime;
    }
  | {
      kind: 'orchestrator_decision';
      runId: ProviderRunId;
      action: 'next' | 'done' | 'blocked';
      reason: string;
      stepName?: string;
      operatorNote?: string;
      at: IsoDateTime;
    }
  | {
      kind: 'permission_request';
      runId: ProviderRunId;
      toolUseId: string;
      toolName: string;
      input: unknown;
      at: IsoDateTime;
    }
  | {
      kind: 'permission_decision';
      runId: ProviderRunId;
      toolUseId: string;
      decision: 'allow' | 'deny';
      scope?: PermissionScope;
      ruleId: PermissionRuleId | null;
      decidedBy: 'engine' | 'user' | 'default';
      reason?: string;
      isUnanswered?: boolean;
      at: IsoDateTime;
    }
  | {
      kind: 'unknown_payload';
      runId: ProviderRunId;
      adapter: string;
      payloadType: string;
      raw: unknown;
      at: IsoDateTime;
    };
