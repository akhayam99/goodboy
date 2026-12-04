import type {
  IsoDateTime,
  AgentId,
  LeadEditFile,
  MessageAttachment,
  PermissionRuleId,
  PermissionScope,
  ProviderId,
  ProviderRunId,
  ProviderUsage,
  SessionId,
  StoppedProcess,
  TurnEvent,
  UserTurnSentVia,
} from '@goodboy/types';
import { isOpenQuestionAnswerText } from '@goodboy/core/context';
import { type ArtifactScanState } from '@goodboy/core/artifacts';
import { permissionSubjectOf } from '../../permissions/permissionSubjectOf';
import { decodeAuthRequiredMessage, decodeCliTooOldMessage, type CliTooOldPayload } from '../turn';
import { failedToolUseIdOf } from './failedToolUseIdOf';
import { isRepeatedStepTransition, repeatsEarlierFallbackNotice } from './repeatedNotices';
import { splitArtifactText } from './split-artifact-blocks';
import { reduceTranscriptTrace } from './transcript-items-trace';

export type TranscriptItem =
  | {
      kind: 'user_text';
      key: string;
      text: string;
      attachments?: ReadonlyArray<MessageAttachment>;
      provider?: ProviderId;
      model?: string;
      sentVia?: UserTurnSentVia;
      isOperatorEcho?: boolean;
      outboxId?: string;
      at: IsoDateTime;
    }
  | {
      kind: 'handoff';
      key: string;
      handoffId: AgentId | null;
      text: string;
      attachments?: ReadonlyArray<MessageAttachment>;
      provider?: ProviderId;
      model?: string;
      at: IsoDateTime;
    }
  | {
      kind: 'auto_delivery';
      key: string;
      runId: ProviderRunId;
      text: string;
      outboxIds?: ReadonlyArray<string>;
      isRepeat?: boolean;
      at: IsoDateTime;
    }
  | { kind: 'assistant_text'; key: string; text: string; runId?: ProviderRunId | null }
  | {
      kind: 'artifact_block';
      key: string;
      artifactKind: string;
      title: string | null;
      complete: boolean;
      runId: ProviderRunId | null;
    }
  | {
      kind: 'tool_call';
      key: string;
      toolUseId: string;
      toolName: string;
      input: unknown;
      output: unknown;
      isError: boolean;
      ended: boolean;
      runId: ProviderRunId;
      startedAt: IsoDateTime;
      endedAt: IsoDateTime | null;
    }
  | { kind: 'file_edit'; key: string; path: string; editType: 'create' | 'modify' | 'delete' }
  | { kind: 'usage'; key: string; usage: ProviderUsage; runId: ProviderRunId; at: IsoDateTime }
  | {
      kind: 'error';
      key: string;
      message: string;
      runId?: ProviderRunId;
      retryable?: boolean;
      failedToolUseId?: string;
    }
  | { kind: 'decision_note'; key: string; message: string; runId: ProviderRunId }
  | {
      kind: 'lead_edit';
      key: string;
      runId: ProviderRunId;
      state: 'applied' | 'undone' | 'pushed';
      sha: string;
      parentSha: string;
      mountId: string;
      worktreePath: string;
      branch: string;
      summary: string;
      files: ReadonlyArray<LeadEditFile>;
    }
  | {
      kind: 'processes_stopped';
      key: string;
      runId: ProviderRunId;
      stopped: ReadonlyArray<StoppedProcess>;
    }
  | {
      kind: 'artifact_capture_failed';
      key: string;
      code: string;
      message: string;
      runId: ProviderRunId;
    }
  | { kind: 'auth_required'; key: string; providerId: ProviderId; identity: string | null }
  | {
      kind: 'cli_too_old';
      key: string;
      runId?: ProviderRunId;
      payload: CliTooOldPayload;
    }
  | { kind: 'skill_invocation'; key: string; skillName: string; args: ReadonlyArray<string> }
  | {
      kind: 'step_transition';
      key: string;
      fromStep: { ordinal: number; name: string };
      toStep: { ordinal: number; name: string };
      carryForwardContext: string;
      sessionId?: SessionId;
      fromAgentId?: AgentId;
      degraded?: true;
      durationMs?: number;
      at: string;
    }
  | {
      kind: 'orchestrator_decision';
      key: string;
      action: 'next' | 'done' | 'blocked';
      reason: string;
      stepName?: string;
      operatorNote?: string;
      at: IsoDateTime;
    }
  | { kind: 'oq_answer'; key: string }
  | { kind: 'done'; key: string; runId?: ProviderRunId }
  | {
      kind: 'permission_request';
      key: string;
      toolUseId: string;
      toolName: string;
      runId: ProviderRunId;
      input: unknown;
      at: IsoDateTime;
    }
  | {
      kind: 'permission_decision';
      key: string;
      toolUseId: string;
      toolName: string;
      runId: ProviderRunId;
      subject: string | null;
      decision: 'allow' | 'deny';
      scope?: PermissionScope;
      ruleId: PermissionRuleId | null;
      decidedBy: 'engine' | 'user' | 'default';
      reason?: string;
      isRecordLine?: boolean;
      at: IsoDateTime;
    };

type SumUsageParams = {
  readonly first: ProviderUsage;
  readonly second: ProviderUsage;
};

const sessionTotalsOf = ({ first, second }: SumUsageParams): Partial<ProviderUsage> => {
  const premium = second.sessionPremiumRequests ?? first.sessionPremiumRequests;
  const nano = second.sessionNanoAiu ?? first.sessionNanoAiu;
  return {
    ...(premium !== undefined && { sessionPremiumRequests: premium }),
    ...(nano !== undefined && { sessionNanoAiu: nano }),
  };
};

const sumUsage = ({ first, second }: SumUsageParams): ProviderUsage => ({
  inputTokens: first.inputTokens + second.inputTokens,
  outputTokens: first.outputTokens + second.outputTokens,
  cachedInputTokens: first.cachedInputTokens + second.cachedInputTokens,
  cacheCreationInputTokens:
    (first.cacheCreationInputTokens ?? 0) + (second.cacheCreationInputTokens ?? 0),
  contextTokens: second.contextTokens ?? first.contextTokens,
  ...(first.premiumRequests !== undefined || second.premiumRequests !== undefined
    ? { premiumRequests: (first.premiumRequests ?? 0) + (second.premiumRequests ?? 0) }
    : {}),
  ...(first.nanoAiu !== undefined || second.nanoAiu !== undefined
    ? { nanoAiu: (first.nanoAiu ?? 0) + (second.nanoAiu ?? 0) }
    : {}),
  ...sessionTotalsOf({ first, second }),
  estimatedCostUsd: first.estimatedCostUsd + second.estimatedCostUsd,
});

type ReduceSnapshot = {
  readonly lastEvent: TurnEvent;
  readonly length: number;
  readonly items: ReadonlyArray<TranscriptItem>;
  readonly callIndex: ReadonlyMap<string, number>;
  readonly permToolNames: ReadonlyMap<string, string>;
  readonly permSubjects: ReadonlyMap<string, string | null>;
  readonly textBuffer: string;
  readonly textKey: string | null;
  readonly textScan: ArtifactScanState | null;
  readonly textRunId: ProviderRunId | null;
  readonly hasUserText: boolean;
};

const snapshots = new WeakMap<TurnEvent, ReduceSnapshot>();

type AssistantTextItemsParams = {
  readonly key: string;
  readonly text: string;
  readonly scan: ArtifactScanState | null;
  readonly runId: ProviderRunId | null;
};

type AssistantTextItemsResult = {
  readonly items: ReadonlyArray<TranscriptItem>;
  readonly scan: ArtifactScanState;
};

const assistantTextItems = ({
  key,
  text,
  scan,
  runId,
}: AssistantTextItemsParams): AssistantTextItemsResult => {
  if (import.meta.env.DEV) {
    const from = scan === null ? 0 : scan.searched;
    reduceTranscriptTrace.textScans += 1;
    reduceTranscriptTrace.textScanChars += text.length - from;
    if (from === 0) {
      reduceTranscriptTrace.textScanRestarts += 1;
    }
  }
  const split = splitArtifactText({ text, scan });
  const segments = split.segments;
  const first = segments[0];
  if (segments.length === 1 && first !== undefined && first.kind === 'prose') {
    return { items: [{ kind: 'assistant_text', key, text, runId }], scan: split.scan };
  }

  const out: TranscriptItem[] = [];
  let proseCount = 0;
  let artifactCount = 0;
  for (const segment of segments) {
    if (segment.kind === 'artifact') {
      out.push({
        kind: 'artifact_block',
        key: `${key}-artifact-${artifactCount}`,
        artifactKind: segment.artifactKind,
        title: segment.title,
        complete: segment.complete,
        runId,
      });
      artifactCount += 1;
      continue;
    }
    const proseKey = proseCount === 0 ? key : `${key}-prose-${proseCount}`;
    proseCount += 1;
    if (segment.text.trim().length === 0) {
      continue;
    }
    out.push({ kind: 'assistant_text', key: proseKey, text: segment.text, runId });
  }
  return { items: out, scan: split.scan };
};

type HandoffItemParams = {
  readonly event: Extract<TurnEvent, { kind: 'user_text' }>;
  readonly index: number;
  readonly handoffId: AgentId | null;
};

const handoffItem = ({ event, index, handoffId }: HandoffItemParams): TranscriptItem => ({
  kind: 'handoff',
  key: `handoff-${index}`,
  handoffId,
  text: event.text,
  ...(event.attachments && event.attachments.length > 0 ? { attachments: event.attachments } : {}),
  ...(event.provider ? { provider: event.provider } : {}),
  ...(event.model ? { model: event.model } : {}),
  at: event.at,
});

export const reduceTranscript = (
  events: ReadonlyArray<TurnEvent>,
): ReadonlyArray<TranscriptItem> => {
  const firstEvent = events.length > 0 ? events[0]! : null;
  const cached = firstEvent !== null ? snapshots.get(firstEvent) : undefined;
  const resumed =
    cached !== undefined &&
    cached.length <= events.length &&
    events[cached.length - 1] === cached.lastEvent
      ? cached
      : null;
  const items: TranscriptItem[] = resumed !== null ? resumed.items.slice() : [];
  const callIndex =
    resumed !== null ? new Map<string, number>(resumed.callIndex) : new Map<string, number>();
  const permToolNames =
    resumed !== null ? new Map<string, string>(resumed.permToolNames) : new Map<string, string>();
  const permSubjects =
    resumed !== null
      ? new Map<string, string | null>(resumed.permSubjects)
      : new Map<string, string | null>();
  let textBuffer = resumed !== null ? resumed.textBuffer : '';
  let textKey: string | null = resumed !== null ? resumed.textKey : null;
  let textScan: ArtifactScanState | null = resumed !== null ? resumed.textScan : null;
  let textRunId: ProviderRunId | null = resumed !== null ? resumed.textRunId : null;
  let hasUserText = resumed !== null ? resumed.hasUserText : false;

  const flushText = () => {
    if (textBuffer.length > 0 && textKey !== null) {
      items.push(
        ...assistantTextItems({ key: textKey, text: textBuffer, scan: textScan, runId: textRunId })
          .items,
      );
    }
    textBuffer = '';
    textKey = null;
    textScan = null;
    textRunId = null;
  };

  for (let i = resumed !== null ? resumed.length : 0; i < events.length; i += 1) {
    const event = events[i]!;
    if (import.meta.env.DEV) {
      reduceTranscriptTrace.processed += 1;
    }
    if (event.kind === 'assistant_text') {
      if (textKey !== null && textRunId !== event.runId) {
        flushText();
      }
      if (textKey === null) {
        textKey = `text-${i}`;
        textRunId = event.runId;
      }
      textBuffer += event.delta;
      continue;
    }
    flushText();

    switch (event.kind) {
      case 'operator_text':
        hasUserText = true;
        items.push({
          kind: 'user_text',
          key: `user-${i}`,
          text: event.text,
          ...(event.attachments !== undefined &&
            event.attachments.length > 0 && { attachments: event.attachments }),
          isOperatorEcho: true,
          ...(event.outboxId !== undefined && { outboxId: event.outboxId }),
          at: event.at,
        });
        break;
      case 'user_text':
        if (event.deliveredBy === 'auto') {
          items.push({
            kind: 'auto_delivery',
            key: `auto-delivery-${i}`,
            runId: event.runId,
            text: event.text,
            ...(event.outboxIds !== undefined && { outboxIds: event.outboxIds }),
            at: event.at,
          });
          break;
        }
        if (isOpenQuestionAnswerText(event.text)) {
          items.push({ kind: 'oq_answer', key: `oq-answer-${i}` });
          break;
        }
        if (event.handoffId !== undefined || !hasUserText) {
          hasUserText = true;
          items.push(handoffItem({ event, index: i, handoffId: event.handoffId ?? null }));
          break;
        }
        items.push({
          kind: 'user_text',
          key: `user-${i}`,
          text: event.text,
          ...(event.attachments && event.attachments.length > 0
            ? { attachments: event.attachments }
            : {}),
          ...(event.provider ? { provider: event.provider } : {}),
          ...(event.model ? { model: event.model } : {}),
          ...(event.sentVia ? { sentVia: event.sentVia } : {}),
          at: event.at,
        });
        break;
      case 'tool_call_start': {
        const key = `tool-${event.toolUseId}`;
        callIndex.set(event.toolUseId, items.length);
        items.push({
          kind: 'tool_call',
          key,
          toolUseId: event.toolUseId,
          toolName: event.toolName,
          input: event.input,
          output: null,
          isError: false,
          ended: false,
          runId: event.runId,
          startedAt: event.at,
          endedAt: null,
        });
        break;
      }
      case 'tool_call_end': {
        const idx = callIndex.get(event.toolUseId);
        if (idx !== undefined) {
          const existing = items[idx];
          if (existing && existing.kind === 'tool_call') {
            items[idx] = {
              ...existing,
              output: event.output,
              isError: event.isError,
              ended: true,
              endedAt: event.at,
            };
          }
        }
        break;
      }
      case 'file_edit':
        items.push({
          kind: 'file_edit',
          key: `edit-${i}`,
          path: event.path,
          editType: event.editType,
        });
        break;
      case 'usage': {
        const previous = items[items.length - 1];
        if (previous !== undefined && previous.kind === 'usage' && previous.runId === event.runId) {
          items[items.length - 1] = {
            ...previous,
            usage: sumUsage({ first: previous.usage, second: event.usage }),
            at: event.at,
          };
          break;
        }
        items.push({
          kind: 'usage',
          key: `usage-${i}`,
          usage: event.usage,
          runId: event.runId,
          at: event.at,
        });
        break;
      }
      case 'error': {
        const authPayload = decodeAuthRequiredMessage(event.message);
        if (authPayload !== null) {
          items.push({
            kind: 'auth_required',
            key: `auth-${i}`,
            providerId: authPayload.providerId,
            identity: authPayload.identity,
          });
          break;
        }
        const cliPayload = decodeCliTooOldMessage(event.message);
        if (cliPayload !== null) {
          items.push({
            kind: 'cli_too_old',
            key: `cli-${i}`,
            ...(event.runId !== undefined && { runId: event.runId }),
            payload: cliPayload,
          });
          break;
        }
        const failedToolUseId = failedToolUseIdOf({ items, runId: event.runId });
        items.push({
          kind: 'error',
          key: `error-${i}`,
          message: event.message,
          runId: event.runId,
          retryable: event.retryable,
          ...(failedToolUseId !== null && { failedToolUseId }),
        });
        break;
      }
      case 'decision_note':
        if (repeatsEarlierFallbackNotice({ items, message: event.message })) {
          items.pop();
          break;
        }
        items.push({
          kind: 'decision_note',
          key: `decision-${i}`,
          message: event.message,
          runId: event.runId,
        });
        break;
      case 'lead_edit': {
        const edit: Extract<TranscriptItem, { kind: 'lead_edit' }> = {
          kind: 'lead_edit',
          key: `lead-edit-${event.sha}-${event.state}`,
          runId: event.runId,
          state: event.state,
          sha: event.sha,
          parentSha: event.parentSha,
          mountId: event.mountId,
          worktreePath: event.worktreePath,
          branch: event.branch,
          summary: event.summary,
          files: event.files,
        };
        const earlier = items.findIndex(
          (item) => item.kind === 'lead_edit' && item.sha === event.sha,
        );
        if (earlier < 0) {
          items.push(edit);
          break;
        }
        items[earlier] = edit;
        break;
      }
      case 'processes_stopped':
        items.push({
          kind: 'processes_stopped',
          key: `processes-stopped-${i}`,
          runId: event.runId,
          stopped: event.stopped,
        });
        break;
      case 'artifact_capture_failed':
        items.push({
          kind: 'artifact_capture_failed',
          key: `artifact-capture-${i}`,
          code: event.code,
          message: event.message,
          runId: event.runId,
        });
        break;
      case 'skill_invocation':
        items.push({
          kind: 'skill_invocation',
          key: `skill-${i}`,
          skillName: event.skillName,
          args: event.args,
        });
        break;
      case 'step_transition': {
        const transition: Extract<TranscriptItem, { kind: 'step_transition' }> = {
          kind: 'step_transition',
          key: `phase-${i}`,
          fromStep: event.fromStep,
          toStep: event.toStep,
          carryForwardContext: event.carryForwardContext,
          sessionId: event.sessionId,
          fromAgentId: event.fromAgentId,
          degraded: event.degraded,
          durationMs: event.durationMs,
          at: event.at,
        };
        if (!isRepeatedStepTransition({ items, transition })) {
          items.push(transition);
        }
        break;
      }
      case 'orchestrator_decision':
        items.push({
          kind: 'orchestrator_decision',
          key: `orchestrator-${i}`,
          action: event.action,
          reason: event.reason,
          ...(event.stepName != null && { stepName: event.stepName }),
          ...(event.operatorNote != null &&
            event.operatorNote !== '' && { operatorNote: event.operatorNote }),
          at: event.at,
        });
        break;
      case 'done':
        items.push({ kind: 'done', key: `done-${i}`, runId: event.runId });
        break;
      case 'permission_request':
        permToolNames.set(event.toolUseId, event.toolName);
        permSubjects.set(
          event.toolUseId,
          permissionSubjectOf({ toolName: event.toolName, input: event.input }),
        );
        items.push({
          kind: 'permission_request',
          key: `perm-req-${event.toolUseId}-${i}`,
          toolUseId: event.toolUseId,
          toolName: event.toolName,
          runId: event.runId,
          input: event.input,
          at: event.at,
        });
        break;
      case 'permission_decision':
        items.push({
          kind: 'permission_decision',
          key: `perm-dec-${event.toolUseId}-${i}`,
          toolUseId: event.toolUseId,
          toolName: permToolNames.get(event.toolUseId) ?? event.toolUseId,
          subject: permSubjects.get(event.toolUseId) ?? null,
          runId: event.runId,
          decision: event.decision,
          ...(event.scope !== undefined && { scope: event.scope }),
          ruleId: event.ruleId,
          decidedBy: event.decidedBy,
          ...(event.reason !== undefined && { reason: event.reason }),
          at: event.at,
        });
        break;
    }
  }

  const tail =
    textBuffer.length > 0 && textKey !== null
      ? assistantTextItems({ key: textKey, text: textBuffer, scan: textScan, runId: textRunId })
      : null;
  if (tail !== null) {
    textScan = tail.scan;
  }

  if (firstEvent !== null) {
    snapshots.set(firstEvent, {
      lastEvent: events[events.length - 1]!,
      length: events.length,
      items,
      callIndex,
      permToolNames,
      permSubjects,
      textBuffer,
      textKey,
      textScan,
      textRunId,
      hasUserText,
    });
  }

  if (tail !== null) {
    return [...items, ...tail.items];
  }
  return items;
};
