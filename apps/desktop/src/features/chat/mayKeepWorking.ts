import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly event: TurnEvent;
};

type TextParams = {
  readonly value: unknown;
};

const NOTE_LENGTH = 600;
const BACKGROUND_INPUT = 'run_in_background';
const LATER_TOOLS: ReadonlySet<string> = new Set(['Agent', 'Task', 'Monitor', 'ScheduleWakeup']);

const textOf = ({ value }: TextParams): string =>
  typeof value === 'string' ? value : (JSON.stringify(value) ?? '');

export const mayKeepWorking = ({ event }: Params): boolean => {
  if (event.kind === 'tool_call_start') {
    return (
      LATER_TOOLS.has(event.toolName) || textOf({ value: event.input }).includes(BACKGROUND_INPUT)
    );
  }
  if (event.kind !== 'tool_call_end') {
    return false;
  }
  return textOf({ value: event.output }).slice(0, NOTE_LENGTH).includes('background');
};
