import type { AnyVoiceCommand } from '../voiceCommand';
import { SCRIPT_RUN } from './scriptRun';
import { SCRIPT_STOP } from './scriptStop';
import { TERMINAL_ANSWER } from './terminalAnswer';
import { TERMINAL_NEW_TAB } from './terminalNewTab';
import { TERMINAL_PRESS } from './terminalPress';
import { TERMINAL_RUN } from './terminalRun';
import { TERMINAL_OPEN } from './terminalOpen';
import { TERMINAL_CLOSE_TAB } from './terminalCloseTab';
import { TERMINAL_RENAME_TAB } from './terminalRenameTab';
import { TERMINAL_SHOW_TAB } from './terminalShowTab';
import { TERMINAL_SPLIT_DOWN } from './terminalSplitDown';
import { TERMINAL_SPLIT_RIGHT } from './terminalSplitRight';

export const TERMINAL_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  TERMINAL_OPEN,
  TERMINAL_NEW_TAB,
  SCRIPT_RUN,
  TERMINAL_RUN,
  TERMINAL_PRESS,
  TERMINAL_ANSWER,
  SCRIPT_STOP,
  TERMINAL_SHOW_TAB,
  TERMINAL_CLOSE_TAB,
  TERMINAL_RENAME_TAB,
  TERMINAL_SPLIT_RIGHT,
  TERMINAL_SPLIT_DOWN,
];
