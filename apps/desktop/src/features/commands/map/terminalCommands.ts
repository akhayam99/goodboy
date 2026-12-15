import type { AnyVoiceCommand } from '../voiceCommand';
import { TERMINAL_CLOSE } from './terminalClose';
import { TERMINAL_NEW_TAB } from './terminalNewTab';
import { TERMINAL_OPEN } from './terminalOpen';

export const TERMINAL_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  TERMINAL_OPEN,
  TERMINAL_CLOSE,
  TERMINAL_NEW_TAB,
];
