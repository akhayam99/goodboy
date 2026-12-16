import type { AnyVoiceCommand } from '../voiceCommand';
import { SCRIPT_RUN } from './scriptRun';
import { SCRIPT_STOP } from './scriptStop';
import { TERMINAL_CLOSE } from './terminalClose';
import { TERMINAL_NEW_TAB } from './terminalNewTab';
import { TERMINAL_OPEN } from './terminalOpen';

export const TERMINAL_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  TERMINAL_OPEN,
  TERMINAL_CLOSE,
  TERMINAL_NEW_TAB,
  SCRIPT_RUN,
  SCRIPT_STOP,
];
