import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly event: TurnEvent;
};

const NOTE_LENGTH = 600;
const BACKGROUND_INPUT = /run_in_background\\?"\s*:\s*true/;
const LATER_TOOLS: ReadonlySet<string> = new Set(['Agent', 'Task', 'Monitor', 'ScheduleWakeup']);

export const mayKeepWorking = ({ event }: Params): boolean => {
  if (event.kind === 'tool_call_start') {
    return (
      LATER_TOOLS.has(event.toolName) || BACKGROUND_INPUT.test(String(JSON.stringify(event.input)))
    );
  }
  if (event.kind !== 'tool_call_end') {
    return false;
  }
  return String(JSON.stringify(event.output)).slice(0, NOTE_LENGTH).includes('background');
};
