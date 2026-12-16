import type { AnyVoiceCommand } from '../voiceCommand';
import { MENU_CHECK_FOR_UPDATES } from './menuCheckForUpdates';
import { MENU_NEW_WORKSPACE } from './menuNewWorkspace';
import { MENU_RELOAD_APP } from './menuReloadApp';
import { MENU_REPORT_BUG } from './menuReportBug';

export const MENU_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  MENU_NEW_WORKSPACE,
  MENU_REPORT_BUG,
  MENU_CHECK_FOR_UPDATES,
  MENU_RELOAD_APP,
];
