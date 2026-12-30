import type { AnyVoiceCommand } from '../voiceCommand';
import { BRANCH_COMMANDS } from './branchCommands';
import { BROWSER_COMMANDS } from './browserCommands';
import { DIFF_COMMANDS } from './diffCommands';
import { ASK_COMMANDS } from './askCommands';
import { CAPTURE_COMMANDS } from './captureCommands';
import { HOME_COMMANDS } from './homeCommands';
import { INTEGRATION_COMMANDS } from './integrationCommands';
import { LEAD_COMMANDS } from './leadCommands';
import { LOOK_COMMANDS } from './lookCommands';
import { MAIL_COMMANDS } from './mailCommands';
import { TEAM_COMMANDS } from './teamCommands';
import { MENU_COMMANDS } from './menuCommands';
import { NAVIGATION_COMMANDS } from './navigationCommands';
import { RECORD_COMMANDS } from './recordCommands';
import { PROVIDER_COMMANDS } from './providerCommands';
import { PULL_REQUEST_COMMANDS } from './pullRequestCommands';
import { REPORT_ACTION_COMMANDS } from './reportActionCommands';
import { REVIEW_COMMANDS } from './reviewCommands';
import { SESSION_COMMANDS } from './sessionCommands';
import { SESSION_WORK_COMMANDS } from './sessionWorkCommands';
import { SUGGESTION_COMMANDS } from './suggestionCommands';
import { TERMINAL_COMMANDS } from './terminalCommands';
import { VOICE_COMMANDS } from './voiceCommands';
import { WORK_SURFACE_COMMANDS } from './workSurfaceCommands';
import { CHAT_COMMANDS } from './chatCommands';
import { PORT_COMMANDS } from './portCommands';
import { PROJECT_COMMANDS } from './projectCommands';
import { MOUNT_COMMANDS } from './mountCommands';
import { ARTIFACT_COMMANDS } from './artifactCommands';
import { EXPLORE_FILE_COMMANDS } from './exploreFileCommands';
import { CONTEXT_SLOT_COMMANDS } from './contextSlotCommands';
import { MESSAGE_COMMANDS } from './messageCommands';
import { NEW_FORM_COMMANDS } from './newFormCommands';
import { PLAN_COMMENTS_DISCARD } from './planCommentsDiscard';
import { WORK_BOARD_COMMANDS } from './workBoardCommands';
import { WATCH_COMMANDS } from './watchCommands';
import { WORKTREE_COMMANDS } from './worktreeCommands';
import { isOffered } from '../../../shared/platform/isOffered';

export const COMMAND_MAP: ReadonlyArray<AnyVoiceCommand> = [
  ...NAVIGATION_COMMANDS,
  ...SESSION_COMMANDS,
  ...SESSION_WORK_COMMANDS,
  ...SUGGESTION_COMMANDS,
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
  ...HOME_COMMANDS,
  ...CAPTURE_COMMANDS,
  ...RECORD_COMMANDS,
  ...WORK_SURFACE_COMMANDS,
  ...CHAT_COMMANDS,
  ...(isOffered({ thing: 'monitoring' }) ? PORT_COMMANDS : []),
  ...MOUNT_COMMANDS,
  ...ARTIFACT_COMMANDS,
  ...EXPLORE_FILE_COMMANDS,
  ...CONTEXT_SLOT_COMMANDS,
  ...MESSAGE_COMMANDS,
  ...NEW_FORM_COMMANDS,
  PLAN_COMMENTS_DISCARD,
  ...PROVIDER_COMMANDS,
  ...INTEGRATION_COMMANDS,
  ...MENU_COMMANDS,
  ...BROWSER_COMMANDS,
  ...WORK_BOARD_COMMANDS,
  ...WATCH_COMMANDS,
  ...PROJECT_COMMANDS,
  ...MAIL_COMMANDS,
  ...TEAM_COMMANDS,
];
