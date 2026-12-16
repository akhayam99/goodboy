import type { AnyVoiceCommand } from '../voiceCommand';
import { ASK_COMMANDS } from './askCommands';
import { LEAD_COMMANDS } from './leadCommands';
import { LOOK_COMMANDS } from './lookCommands';
import { NAVIGATION_COMMANDS } from './navigationCommands';
import { SESSION_COMMANDS } from './sessionCommands';
import { TERMINAL_COMMANDS } from './terminalCommands';
import { VOICE_COMMANDS } from './voiceCommands';
import { WORK_BOARD_COMMANDS } from './workBoardCommands';

export const COMMAND_MAP: ReadonlyArray<AnyVoiceCommand> = [
  ...NAVIGATION_COMMANDS,
  ...SESSION_COMMANDS,
  ...LEAD_COMMANDS,
  ...TERMINAL_COMMANDS,
  ...LOOK_COMMANDS,
  ...VOICE_COMMANDS,
  ...ASK_COMMANDS,
  ...WORK_BOARD_COMMANDS,
];
