import type { ProviderRunId, TurnEvent } from '@goodboy/types';
import { displayPath } from '../../../../shared/utils/display-path';

type ToolOutcome = 'finished' | 'failed' | 'unrecorded';

export type EarlierToolCall = {
  readonly toolName: string;
  readonly input: unknown;
  readonly outcome: ToolOutcome;
};

export type EarlierWork = {
  readonly attempts: number;
  readonly files: ReadonlyArray<string>;
  readonly toolCalls: ReadonlyArray<EarlierToolCall>;
  readonly text: string;
};

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly runId: ProviderRunId;
  readonly workingDir: string;
};

export const earlierWorkOf = ({ events, runId, workingDir }: Params): EarlierWork | null => {
  const requestIndex = events.map((event) => event.kind).lastIndexOf('user_text');
  const runIds = new Set<ProviderRunId>();
  const files = new Set<string>();
  const toolCalls = new Map<string, EarlierToolCall>();
  const texts = new Map<ProviderRunId, string>();
  for (const event of events.slice(requestIndex + 1)) {
    if (event.runId === runId) {
      continue;
    }
    if (event.kind === 'assistant_text') {
      texts.set(event.runId, `${texts.get(event.runId) ?? ''}${event.delta}`);
      if (event.delta.trim() !== '') {
        runIds.add(event.runId);
      }
      continue;
    }
    if (event.kind === 'file_edit') {
      files.add(displayPath(event.path, workingDir));
      runIds.add(event.runId);
      continue;
    }
    if (event.kind === 'tool_call_start') {
      toolCalls.set(`${event.runId}:${event.toolUseId}`, {
        toolName: event.toolName,
        input: event.input,
        outcome: 'unrecorded',
      });
      runIds.add(event.runId);
      continue;
    }
    if (event.kind === 'tool_call_end') {
      const key = `${event.runId}:${event.toolUseId}`;
      const started = toolCalls.get(key);
      if (started !== undefined) {
        toolCalls.set(key, { ...started, outcome: event.isError ? 'failed' : 'finished' });
      }
    }
  }
  if (runIds.size === 0) {
    return null;
  }
  return {
    attempts: runIds.size,
    files: [...files],
    toolCalls: [...toolCalls.values()],
    text: [...texts.values()]
      .map((text) => text.trim())
      .filter((text) => text !== '')
      .join('\n\n'),
  };
};
