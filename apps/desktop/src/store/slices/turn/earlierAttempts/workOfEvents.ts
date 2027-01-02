import type { ProviderRunId, TurnEvent } from '@goodboy/types';
import { displayPath } from '../../../../shared/utils/display-path';

type ToolOutcome = 'finished' | 'failed' | 'unrecorded';

export type EarlierToolCall = {
  readonly toolName: string;
  readonly input: unknown;
  readonly outcome: ToolOutcome;
};

export type WorkOfEvents = {
  readonly runIds: ReadonlySet<ProviderRunId>;
  readonly files: ReadonlyArray<string>;
  readonly toolCalls: ReadonlyArray<EarlierToolCall>;
  readonly texts: ReadonlyMap<ProviderRunId, string>;
};

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly workingDir: string;
};

export const workOfEvents = ({ events, workingDir }: Params): WorkOfEvents => {
  const runIds = new Set<ProviderRunId>();
  const files = new Set<string>();
  const toolCalls = new Map<string, EarlierToolCall>();
  const texts = new Map<ProviderRunId, string>();
  for (const event of events) {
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
  return { runIds, files: [...files], toolCalls: [...toolCalls.values()], texts };
};
