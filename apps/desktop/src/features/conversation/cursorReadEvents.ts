import type { ParseContext } from '@goodboy/core/providers';
import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly line: string;
  readonly ctx: ParseContext;
};

type ValueParams = {
  readonly value: unknown;
  readonly key: string;
};

const childOf = ({ value, key }: ValueParams): unknown =>
  typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;

export const cursorReadEvents = ({ line, ctx }: Params): ReadonlyArray<TurnEvent> => {
  const trimmed = line.trim();
  if (!trimmed.startsWith('{')) {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return [];
  }
  if (childOf({ value: parsed, key: 'type' }) !== 'tool_call') {
    return [];
  }
  if (childOf({ value: parsed, key: 'subtype' }) !== 'started') {
    return [];
  }
  const toolCall = childOf({ value: parsed, key: 'tool_call' });
  const args = childOf({ value: childOf({ value: toolCall, key: 'readToolCall' }), key: 'args' });
  const path = childOf({ value: args, key: 'path' });
  if (typeof path !== 'string' || path.trim() === '') {
    return [];
  }
  const toolUseId = childOf({ value: parsed, key: 'call_id' });
  return [
    {
      kind: 'tool_call_start',
      runId: ctx.runId,
      toolUseId: typeof toolUseId === 'string' ? toolUseId : `${ctx.runId}-read`,
      toolName: 'read',
      input: { path },
      at: ctx.now(),
    },
  ];
};
