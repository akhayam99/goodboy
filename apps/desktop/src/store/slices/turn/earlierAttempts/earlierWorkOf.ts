import { classifyProviderError } from '@goodboy/core/providers';
import type { ProviderRunId, TurnEvent } from '@goodboy/types';
import { workOfEvents, type EarlierToolCall } from './workOfEvents';

const MAX_REFUSAL_CHARS = 200;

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

type TextParams = {
  readonly text: string;
};

const isFullChatRefusal = ({ text }: TextParams): boolean =>
  text.length <= MAX_REFUSAL_CHARS &&
  classifyProviderError({ message: text }).kind === 'context_full';

export const earlierWorkOf = ({ events, runId, workingDir }: Params): EarlierWork | null => {
  const requestIndex = events.map((event) => event.kind).lastIndexOf('user_text');
  const work = workOfEvents({
    events: events.slice(requestIndex + 1).filter((event) => event.runId !== runId),
    workingDir,
  });
  const texts = [...work.texts.values()].filter((text) => !isFullChatRefusal({ text }));
  const hasWork = work.files.length > 0 || work.toolCalls.length > 0 || texts.length > 0;
  if (work.runIds.size === 0 || !hasWork) {
    return null;
  }
  return {
    attempts: work.runIds.size,
    files: work.files,
    toolCalls: work.toolCalls,
    text: texts
      .map((text) => text.trim())
      .filter((text) => text !== '')
      .join('\n\n'),
  };
};
