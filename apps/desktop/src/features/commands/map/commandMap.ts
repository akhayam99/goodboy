import type { AnyVoiceCommand } from '../voiceCommand';
import { LEAD_ALLOW } from './leadAllow';
import { PLACE_OPEN } from './placeOpen';
import { SESSION_ARCHIVE } from './sessionArchive';
import { THEME_SET } from './themeSet';

export const COMMAND_MAP: ReadonlyArray<AnyVoiceCommand> = [
  PLACE_OPEN,
  SESSION_ARCHIVE,
  LEAD_ALLOW,
  THEME_SET,
];
