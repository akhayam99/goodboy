import type { TurnEvent } from '@goodboy/types';
import { THINKING_PHRASE, WRITING_PHRASE } from '../../chat/utils/livePhraseOf';
import { toolCommandOf } from '../../chat/utils/toolCommandOf';
import { toolFilePath } from '../../chat/utils/toolFilePath';
import { workingPhraseOf, type LastTool } from '../../live-state/workingPhraseOf';

const SCAN_EVENTS = 60;

type Params = {
  readonly events: ReadonlyArray<TurnEvent> | undefined;
  readonly tool: LastTool | null | undefined;
};

export const agentLivePhraseOf = ({ events, tool = null }: Params): string | null => {
  if (events === undefined || events.length === 0) {
    return tool === null ? null : workingPhraseOf({ tool, project: null });
  }
  const endedIds = new Set<string>();
  const oldest = Math.max(0, events.length - SCAN_EVENTS);
  for (let index = events.length - 1; index >= oldest; index -= 1) {
    const event = events[index];
    if (event?.kind === 'tool_call_end') {
      endedIds.add(event.toolUseId);
    }
    if (event?.kind === 'tool_call_start' && !endedIds.has(event.toolUseId)) {
      const name = event.toolName;
      const command = toolCommandOf({ input: event.input });
      const path = toolFilePath({ input: event.input });
      return workingPhraseOf({ tool: { name, command, path }, project: null });
    }
    if (event?.kind === 'file_edit') {
      const edit = { name: 'Edit', command: null, path: event.path };
      return workingPhraseOf({ tool: edit, project: null });
    }
    if (event?.kind === 'assistant_text') {
      return WRITING_PHRASE;
    }
    if (event?.kind === 'user_text' || event?.kind === 'done') {
      return THINKING_PHRASE;
    }
  }
  return THINKING_PHRASE;
};
