import type { AnyVoiceCommand } from '../voiceCommand';
import { BRANCH_COMMANDS } from './branchCommands';
import { BROWSER_COMMANDS } from './browserCommands';
import { DIFF_COMMANDS } from './diffCommands';
import { ASK_COMMANDS } from './askCommands';
import { INTEGRATION_COMMANDS } from './integrationCommands';
import { LEAD_COMMANDS } from './leadCommands';
import { LOOK_COMMANDS } from './lookCommands';
import { MENU_COMMANDS } from './menuCommands';
import { NAVIGATION_COMMANDS } from './navigationCommands';
import { PROVIDER_COMMANDS } from './providerCommands';
import { PULL_REQUEST_COMMANDS } from './pullRequestCommands';
import { REPORT_ACTION_COMMANDS } from './reportActionCommands';
import { REVIEW_COMMANDS } from './reviewCommands';
import { SESSION_COMMANDS } from './sessionCommands';
import { TERMINAL_COMMANDS } from './terminalCommands';
import { VOICE_COMMANDS } from './voiceCommands';
import { WORK_BOARD_COMMANDS } from './workBoardCommands';
import { WORKTREE_COMMANDS } from './worktreeCommands';

export const COMMAND_MAP: ReadonlyArray<AnyVoiceCommand> = [
  ...NAVIGATION_COMMANDS,
  ...SESSION_COMMANDS,
  ...LEAD_COMMANDS,
  ...TERMINAL_COMMANDS,
  ...LOOK_COMMANDS,
  ...VOICE_COMMANDS,
  ...PULL_REQUEST_COMMANDS,
  ...REVIEW_COMMANDS,
  ...DIFF_COMMANDS,
  ...WORKTREE_COMMANDS,
  ...BRANCH_COMMANDS,
  ...REPORT_ACTION_COMMANDS,
  ...ASK_COMMANDS,
  ...PROVIDER_COMMANDS,
  ...INTEGRATION_COMMANDS,
  ...MENU_COMMANDS,
  ...BROWSER_COMMANDS,
  ...WORK_BOARD_COMMANDS,
];
