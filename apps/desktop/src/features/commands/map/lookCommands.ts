import type { AnyVoiceCommand } from '../voiceCommand';
import { DOCK_CLOSE } from './dockClose';
import { DOCK_MAXIMIZE } from './dockMaximize';
import { DOCK_OPEN } from './dockOpen';
import { HELP_TOGGLE } from './helpToggle';
import { INNER_COLUMN_TOGGLE } from './innerColumnToggle';
import { PANELS_RESET } from './panelsReset';
import { SIDEBAR_TOGGLE } from './sidebarToggle';
import { THEME_SET } from './themeSet';
import { WINDOW_TRANSLUCENT } from './windowTranslucent';
import { ZOOM_IN } from './zoomIn';
import { ZOOM_OUT } from './zoomOut';
import { ZOOM_RESET } from './zoomReset';
import { ZOOM_SET } from './zoomSet';

export const LOOK_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  THEME_SET,
  WINDOW_TRANSLUCENT,
  SIDEBAR_TOGGLE,
  DOCK_OPEN,
  DOCK_CLOSE,
  DOCK_MAXIMIZE,
  ZOOM_IN,
  ZOOM_OUT,
  ZOOM_RESET,
  ZOOM_SET,
  HELP_TOGGLE,
  INNER_COLUMN_TOGGLE,
  PANELS_RESET,
];
