import type {
  IsoDateTime,
  ProviderLimits,
  ProviderRunId,
  RequestUsage,
  TurnEvent,
} from '@goodboy/types';
import { devWarn } from '../../dev-log';
import { LARGE_REQUEST_MIN_PROMPT_TOKENS, requestPromptTokens } from '../priceLevels';
import { parseJsonAllowingControlChars } from './parseJsonAllowingControlChars';
import { longCacheWriteTokensOf } from './longCacheWriteTokensOf';
import { createPermissionRequestEvent } from '../../permissions/events';
import { blockBoundaryPrefix, resetTextBoundary } from './text-boundary';
import {
  closeStreamedBlock,
  resetStreamedText,
  streamedTextEvents,
  takeStreamedBlock,
  type StreamedTextState,
} from './streamedText';
import { unreportedUsageOf } from './unreportedUsageOf';

export type ParseContext = {
  readonly runId: ProviderRunId;
  streamedText?: StreamedTextState;
  readonly now: () => IsoDateTime;
  readonly onUnknown?: (type: string, payload: unknown) => void;
  readonly onProviderLimits?: (limits: ProviderLimits) => void;
  lastAssistantContextTokens?: number;
  largeRequests?: Map<string, RequestUsage>;
  openRequests?: Map<string, RequestUsage>;
};

export type AnthropicEnvelopeParserOptions = {
  readonly adapter: string;
  readonly logTag: string;
};

const MEMORY_SHORTENED_NOTE = 'The chat got long. The model now works from a shorter memory of it.';

const KNOWN_PAYLOAD_TYPES: ReadonlySet<string> = new Set([
  'system',
  'assistant',
  'user',
  'result',
  'stream_event',
]);

const BLOCK_BOUNDARY_PAYLOAD_TYPES: ReadonlySet<string> = new Set(['user', 'result', 'tool_call']);

type StreamEvent = {
  readonly type?: unknown;
  readonly delta?: { readonly type?: unknown; readonly text?: unknown };
};

const isStreamEvent = (value: unknown): value is StreamEvent =>
  typeof value === 'object' && value !== null;

type StreamEventParams = {
  readonly payload: Record<string, unknown>;
  readonly ctx: ParseContext;
  readonly at: IsoDateTime;
};

type ResultEndParams = {
  readonly payload: Record<string, unknown>;
  readonly runId: ProviderRunId;
  readonly at: IsoDateTime;
};

type ErrorListParams = {
  readonly errors: unknown;
};

const RESULT_ERROR_FALLBACK = 'The run ended with an error and no message.';

const errorListTextOf = ({ errors }: ErrorListParams): string | null => {
  const lines = Array.isArray(errors)
    ? errors.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '')
    : [];
  return lines.length === 0 ? null : lines.join('\n');
};

const resultEndOf = ({ payload, runId, at }: ResultEndParams): TurnEvent => {
  const errorText = typeof payload.error === 'string' ? payload.error : null;
  const resultText = typeof payload.result === 'string' ? payload.result.trim() : '';
  if (payload.is_error === true) {
    const listText = errorListTextOf({ errors: payload.errors }) ?? RESULT_ERROR_FALLBACK;
    const message = errorText ?? (resultText === '' ? listText : resultText);
    return { kind: 'error', runId, message, at };
  }
  if (payload.subtype !== 'success' && errorText !== null) {
    return { kind: 'error', runId, message: errorText, at };
  }
  return { kind: 'done', runId, at };
};

const streamEventEvents = ({ payload, ctx, at }: StreamEventParams): ReadonlyArray<TurnEvent> => {
  if (payload.parent_tool_use_id != null) {
    return [];
  }
  const event = payload.event;
  if (!isStreamEvent(event)) {
    return [];
  }
  if (event.type === 'message_start') {
    resetStreamedText({ ctx });
    return [];
  }
  if (event.type === 'content_block_start' || event.type === 'content_block_stop') {
    closeStreamedBlock({ ctx });
    return [];
  }
  const delta = event.delta;
  if (event.type !== 'content_block_delta' || delta?.type !== 'text_delta') {
    return [];
  }
  if (typeof delta.text !== 'string') {
    return [];
  }
  return streamedTextEvents({ ctx, text: delta.text, at });
};

type AssistantMessage = {
  readonly id?: string;
  readonly content?: ReadonlyArray<AssistantContentBlock>;
  readonly usage?: UsagePayload;
};

type AssistantContentBlock =
  | { type: 'text'; text: string }
  | {
      type: 'tool_use';
      id: string;
      name: string;
      input: unknown;
    };

type ToolResultBlock = {
  readonly tool_use_id: string;
  readonly content?: unknown;
  readonly is_error?: boolean;
};

type UserMessage = {
  readonly content?: ReadonlyArray<ToolResultBlock | { type: string }>;
};

type UsagePayload = {
  readonly input_tokens?: number;
  readonly output_tokens?: number;
  readonly cache_read_input_tokens?: number;
  readonly cache_creation_input_tokens?: number;
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly cacheReadTokens?: number;
  readonly cacheCreationInputTokens?: number;
  readonly cacheWriteTokens?: number;
};

type ContextTokenParams = {
  readonly usage: UsagePayload | undefined;
};

type CacheCreationParams = {
  readonly usage: UsagePayload;
};

const cacheCreationTokens = ({ usage }: CacheCreationParams): number | undefined =>
  usage.cache_creation_input_tokens ?? usage.cacheCreationInputTokens ?? usage.cacheWriteTokens;

type RecordRequestParams = {
  readonly ctx: ParseContext;
  readonly messageId: string | undefined;
  readonly usage: UsagePayload | undefined;
  readonly isMainAgent: boolean;
};

const recordRequest = ({ ctx, messageId, usage, isMainAgent }: RecordRequestParams): void => {
  if (usage == null) {
    return;
  }
  const longCacheWrite = longCacheWriteTokensOf({ usage });
  const request: RequestUsage = {
    inputTokens: usage.input_tokens ?? usage.inputTokens ?? 0,
    outputTokens: usage.output_tokens ?? usage.outputTokens ?? 0,
    cachedInputTokens: usage.cache_read_input_tokens ?? usage.cacheReadTokens ?? 0,
    cacheCreationInputTokens: cacheCreationTokens({ usage }) ?? 0,
    ...(longCacheWrite !== undefined && { longCacheWriteInputTokens: longCacheWrite }),
  };
  if (isMainAgent) {
    const open = ctx.openRequests ?? new Map<string, RequestUsage>();
    open.set(messageId ?? `request-${open.size}`, request);
    ctx.openRequests = open;
  }
  if (requestPromptTokens({ request, isCacheInInput: false }) <= LARGE_REQUEST_MIN_PROMPT_TOKENS) {
    return;
  }
  const requests = ctx.largeRequests ?? new Map<string, RequestUsage>();
  requests.set(messageId ?? `request-${requests.size}`, request);
  ctx.largeRequests = requests;
};

const contextTokensFromUsage = ({ usage }: ContextTokenParams): number | null => {
  if (usage == null) {
    return null;
  }
  const input = usage.input_tokens ?? usage.inputTokens;
  const output = usage.output_tokens ?? usage.outputTokens;
  const cached = usage.cache_read_input_tokens ?? usage.cacheReadTokens;
  const cacheCreation = cacheCreationTokens({ usage });
  if (
    typeof input !== 'number' &&
    typeof output !== 'number' &&
    typeof cached !== 'number' &&
    typeof cacheCreation !== 'number'
  ) {
    return null;
  }
  return (input ?? 0) + (output ?? 0) + (cached ?? 0) + (cacheCreation ?? 0);
};

const FILE_EDIT_TOOLS: ReadonlySet<string> = new Set([
  'Edit',
  'MultiEdit',
  'Write',
  'NotebookEdit',
]);

function fileEditFromInput(
  toolName: string,
  input: unknown,
): { path: string; editType: 'create' | 'modify' | 'delete' } | null {
  if (!FILE_EDIT_TOOLS.has(toolName)) {
    return null;
  }
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const record = input as Record<string, unknown>;
  const path = typeof record.file_path === 'string' ? record.file_path : null;
  if (!path) {
    return null;
  }
  const editType: 'create' | 'modify' | 'delete' = toolName === 'Write' ? 'create' : 'modify';
  return { path, editType };
}

type PermissionDenial = {
  readonly tool_name: string;
  readonly tool_use_id: string;
  readonly tool_input?: unknown;
};

const isPermissionDenial = (value: unknown): value is PermissionDenial => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.tool_name === 'string' &&
    record.tool_name !== '' &&
    typeof record.tool_use_id === 'string' &&
    record.tool_use_id !== ''
  );
};

type Params = {
  readonly denials: unknown;
  readonly runId: ProviderRunId;
  readonly at: IsoDateTime;
};

const permissionRequestsFromDenials = ({
  denials,
  runId,
  at,
}: Params): ReadonlyArray<TurnEvent> => {
  if (!Array.isArray(denials)) {
    return [];
  }
  const entries: ReadonlyArray<unknown> = denials;
  return entries.filter(isPermissionDenial).map((denial) =>
    createPermissionRequestEvent({
      runId,
      toolUseId: denial.tool_use_id,
      toolName: denial.tool_name,
      input: denial.tool_input ?? null,
      at,
    }),
  );
};

function isToolResultBlock(block: unknown): block is ToolResultBlock {
  return (
    typeof block === 'object' &&
    block !== null &&
    'tool_use_id' in block &&
    typeof (block as { tool_use_id: unknown }).tool_use_id === 'string'
  );
}

type EnvelopeValueParams = {
  readonly value: unknown;
  readonly ctx: ParseContext;
  readonly opts: AnthropicEnvelopeParserOptions;
};

export const parseAnthropicEnvelopeValue = ({
  value,
  ctx,
  opts,
}: EnvelopeValueParams): ReadonlyArray<TurnEvent> => {
  const payload = value as { type?: string } & Record<string, unknown>;

  const at = ctx.now();

  if (
    payload.parent_tool_use_id == null &&
    typeof payload.type === 'string' &&
    BLOCK_BOUNDARY_PAYLOAD_TYPES.has(payload.type)
  ) {
    closeStreamedBlock({ ctx });
  }

  switch (payload.type) {
    case 'stream_event':
      return streamEventEvents({ payload, ctx, at });

    case 'assistant': {
      const message = payload.message as AssistantMessage | undefined;
      const contextTokens = contextTokensFromUsage({ usage: message?.usage });
      if (contextTokens != null) {
        ctx.lastAssistantContextTokens = contextTokens;
      }
      recordRequest({
        ctx,
        messageId: message?.id,
        usage: message?.usage,
        isMainAgent: payload.parent_tool_use_id == null,
      });
      return parseAssistant({
        message,
        ctx,
        at,
        isDelta: typeof payload.timestamp_ms === 'number' && payload.model_call_id === undefined,
      });
    }

    case 'user':
      return parseUser(payload.message as UserMessage | undefined, ctx, at);

    case 'result': {
      const usage = (payload.usage as UsagePayload | undefined) ?? {};
      const input = usage.input_tokens ?? usage.inputTokens;
      const output = usage.output_tokens ?? usage.outputTokens;
      const cached = usage.cache_read_input_tokens ?? usage.cacheReadTokens;
      const cacheCreation = cacheCreationTokens({ usage });
      const longCacheWrite = longCacheWriteTokensOf({ usage });
      const hasUsage = [input, output, cached, cacheCreation].some(
        (tokens) => typeof tokens === 'number',
      );
      const unreported = hasUsage ? null : unreportedUsageOf({ ctx });
      const contextTokens = ctx.lastAssistantContextTokens;
      delete ctx.lastAssistantContextTokens;
      const largeRequests = [...(ctx.largeRequests?.values() ?? [])];
      delete ctx.largeRequests;
      delete ctx.openRequests;
      const events: TurnEvent[] = [];
      if (unreported !== null) {
        events.push(unreported);
      }
      if (unreported === null && (hasUsage || contextTokens != null)) {
        events.push({
          kind: 'usage',
          runId: ctx.runId,
          usage: {
            inputTokens: input ?? 0,
            outputTokens: output ?? 0,
            cachedInputTokens: cached ?? 0,
            cacheCreationInputTokens: cacheCreation ?? 0,
            ...(longCacheWrite !== undefined && { longCacheWriteInputTokens: longCacheWrite }),
            ...(contextTokens != null && { contextTokens }),
            ...(largeRequests.length > 0 && { largeRequests }),
            estimatedCostUsd: 0,
          },
          at,
        });
      }
      events.push(
        ...permissionRequestsFromDenials({
          denials: payload.permission_denials,
          runId: ctx.runId,
          at,
        }),
      );
      events.push(resultEndOf({ payload, runId: ctx.runId, at }));
      resetTextBoundary({ runId: ctx.runId });
      resetStreamedText({ ctx });
      return events;
    }

    case 'system': {
      const subtype = payload.subtype as string | undefined;
      const sessionId = payload.session_id;
      if (subtype === 'init' && typeof sessionId === 'string' && sessionId.length > 0) {
        return [
          {
            kind: 'provider_session_init',
            runId: ctx.runId,
            providerSessionId: sessionId,
            at,
          },
        ];
      }
      if (subtype === 'compact_boundary' && payload.parent_tool_use_id == null) {
        delete ctx.lastAssistantContextTokens;
        return [
          {
            kind: 'decision_note',
            runId: ctx.runId,
            message: MEMORY_SHORTENED_NOTE,
            memory: 'shortened',
            at,
          },
        ];
      }
      return [];
    }

    default:
      if (typeof payload.type === 'string' && !KNOWN_PAYLOAD_TYPES.has(payload.type)) {
        devWarn(`[${opts.logTag}] unknown stream-json payload type: ${payload.type}`);
        ctx.onUnknown?.(payload.type, payload);
        return [
          {
            kind: 'unknown_payload',
            runId: ctx.runId,
            adapter: opts.adapter,
            payloadType: payload.type,
            raw: payload,
            at,
          },
        ];
      }
      return [];
  }
};

type AssistantTextParams = {
  readonly text: string;
  readonly ctx: ParseContext;
  readonly at: IsoDateTime;
  readonly isDelta: boolean;
};

const assistantTextEvents = ({
  text,
  ctx,
  at,
  isDelta,
}: AssistantTextParams): ReadonlyArray<TurnEvent> => {
  if (isDelta) {
    return streamedTextEvents({ ctx, text, at });
  }
  if (takeStreamedBlock({ ctx, text })) {
    return [];
  }
  const prefix = blockBoundaryPrefix({ runId: ctx.runId, text });
  return [{ kind: 'assistant_text', runId: ctx.runId, delta: `${prefix}${text}`, at }];
};

type AssistantParams = {
  readonly message: AssistantMessage | undefined;
  readonly ctx: ParseContext;
  readonly at: IsoDateTime;
  readonly isDelta: boolean;
};

function parseAssistant({ message, ctx, at, isDelta }: AssistantParams): ReadonlyArray<TurnEvent> {
  const blocks = message?.content ?? [];
  const events: TurnEvent[] = [];

  for (const block of blocks) {
    if (block.type === 'text' && block.text.length > 0) {
      events.push(...assistantTextEvents({ text: block.text, ctx, at, isDelta }));
    } else if (block.type === 'tool_use') {
      events.push({
        kind: 'tool_call_start',
        runId: ctx.runId,
        toolUseId: block.id,
        toolName: block.name,
        input: block.input,
        at,
      });
      const edit = fileEditFromInput(block.name, block.input);
      if (edit) {
        events.push({
          kind: 'file_edit',
          runId: ctx.runId,
          path: edit.path,
          editType: edit.editType,
          at,
        });
      }
    }
  }
  return events;
}

function parseUser(
  message: UserMessage | undefined,
  ctx: ParseContext,
  at: IsoDateTime,
): ReadonlyArray<TurnEvent> {
  const blocks = message?.content ?? [];
  const events: TurnEvent[] = [];
  for (const block of blocks) {
    if (isToolResultBlock(block)) {
      events.push({
        kind: 'tool_call_end',
        runId: ctx.runId,
        toolUseId: block.tool_use_id,
        output: block.content ?? null,
        isError: block.is_error === true,
        at,
      });
    }
  }
  return events;
}

export const parseAnthropicEnvelopeLine = (
  line: string,
  ctx: ParseContext,
  opts: AnthropicEnvelopeParserOptions,
): ReadonlyArray<TurnEvent> => {
  const trimmed = line.trim();
  if (trimmed.length === 0) {
    return [];
  }
  const parsed = parseJsonAllowingControlChars({ text: trimmed });
  if (!parsed.ok) {
    devWarn(`[${opts.logTag}] dropped a stream-json line that is not json`);
    return [];
  }
  return parseAnthropicEnvelopeValue({ value: parsed.value, ctx, opts });
};
