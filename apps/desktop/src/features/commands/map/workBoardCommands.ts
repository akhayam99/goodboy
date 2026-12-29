import type { AnyVoiceCommand } from '../voiceCommand';
import { APP_CLOSE } from './appClose';
import { APP_UNDO } from './appUndo';
import { ASK_RESET } from './askReset';
import { BOARD_CLEAR_FILTER } from './boardClearFilter';
import { BOARD_FILTER } from './boardFilter';
import { CALENDAR_NEXT } from './calendarNext';
import { CALENDAR_PREVIOUS } from './calendarPrevious';
import { CALENDAR_TODAY } from './calendarToday';
import { CALENDAR_VIEW } from './calendarView';
import { CAPTURE_ADD } from './captureAdd';
import { MEETING_DELETE } from './meetingDelete';
import { MEETING_MERGE } from './meetingMerge';
import { NOTIFICATION_COMMANDS } from './notificationCommands';
import { REMINDER_COMMANDS } from './reminderCommands';
import { REMINDER_CREATE } from './reminderCreate';
import { SAVED_COMMAND_DELETE } from './savedCommandDelete';
import { TASK_COMMANDS } from './taskCommands';
import { TASK_LIST_REFRESH } from './taskListRefresh';
import { TERMINAL_SEND_LAST_OUTPUT } from './terminalSendLastOutput';
import { isOffered } from '../../../shared/platform/isOffered';

export const WORK_BOARD_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  BOARD_FILTER,
  BOARD_CLEAR_FILTER,
  CALENDAR_TODAY,
  CALENDAR_NEXT,
  CALENDAR_PREVIOUS,
  CALENDAR_VIEW,
  CAPTURE_ADD,
  REMINDER_CREATE,
  ...REMINDER_COMMANDS,
  ...(isOffered({ thing: 'transcripts' }) ? [MEETING_DELETE, MEETING_MERGE] : []),
  ...NOTIFICATION_COMMANDS,
  ...TASK_COMMANDS,
  TASK_LIST_REFRESH,
  SAVED_COMMAND_DELETE,
  TERMINAL_SEND_LAST_OUTPUT,
  APP_CLOSE,
  APP_UNDO,
  ASK_RESET,
];
