import type { AnyVoiceCommand } from '../voiceCommand';
import { BROWSER_BACK } from './browserBack';
import { BROWSER_ALL_TABS } from './browserAllTabs';
import { BROWSER_CLOSE_TAB } from './browserCloseTab';
import { BROWSER_FORWARD } from './browserForward';
import { BROWSER_LEND } from './browserLend';
import { BROWSER_LET_ACT } from './browserLetAct';
import { BROWSER_NEXT_TAB } from './browserNextTab';
import { BROWSER_OPEN } from './browserOpen';
import { BROWSER_PIN } from './browserPin';
import { BROWSER_PREV_TAB } from './browserPrevTab';
import { BROWSER_RELOAD } from './browserReload';
import { BROWSER_REOPEN_TAB } from './browserReopenTab';
import { BROWSER_SEND_TO_AGENT } from './browserSendToAgent';
import { BROWSER_SHOW_TAB } from './browserShowTab';
import { BROWSER_TAKE_BACK } from './browserTakeBack';

export const BROWSER_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  BROWSER_OPEN,
  BROWSER_NEXT_TAB,
  BROWSER_PREV_TAB,
  BROWSER_CLOSE_TAB,
  BROWSER_REOPEN_TAB,
  BROWSER_PIN,
  BROWSER_SEND_TO_AGENT,
  BROWSER_RELOAD,
  BROWSER_BACK,
  BROWSER_FORWARD,
  BROWSER_ALL_TABS,
  BROWSER_SHOW_TAB,
  BROWSER_LEND,
  BROWSER_LET_ACT,
  BROWSER_TAKE_BACK,
];
