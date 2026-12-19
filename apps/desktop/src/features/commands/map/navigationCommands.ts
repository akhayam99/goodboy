import type { AnyVoiceCommand } from '../voiceCommand';
import { ASSISTANT_OPEN } from './assistantOpen';
import { NAV_BACK } from './navBack';
import { NAV_FORWARD } from './navForward';
import { PALETTE_OPEN } from './paletteOpen';
import { PLACE_OPEN } from './placeOpen';
import { SEARCH_RUN } from './searchRun';
import { SESSION_LENS } from './sessionLens';
import { SESSION_NEXT_NEEDS_YOU } from './sessionNextNeedsYou';
import { SESSION_STEPS } from './sessionSteps';
import { SETTING_SET } from './settingSet';
import { SETTINGS_OPEN } from './settingsOpen';
import { NAV_UP } from './navUp';
import { WORKSPACE_OPEN } from './workspaceOpen';

export const NAVIGATION_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  PLACE_OPEN,
  NAV_BACK,
  NAV_FORWARD,
  SESSION_LENS,
  SETTINGS_OPEN,
  SETTING_SET,
  PALETTE_OPEN,
  ASSISTANT_OPEN,
  SEARCH_RUN,
  NAV_UP,
  WORKSPACE_OPEN,
  SESSION_NEXT_NEEDS_YOU,
  ...SESSION_STEPS,
];
