import type { AnyVoiceCommand } from '../voiceCommand';
import { BROWSER_BACK } from './browserBack';
import { BROWSER_ALL_TABS } from './browserAllTabs';
import { BROWSER_CLEAR_SITE } from './browserClearSite';
import { BROWSER_CLOSE_TAB } from './browserCloseTab';
import { BROWSER_FORWARD } from './browserForward';
import { BROWSER_NEXT_TAB } from './browserNextTab';
import { BROWSER_OPEN } from './browserOpen';
import { BROWSER_OPEN_LINK } from './browserOpenLink';
import { BROWSER_PIN } from './browserPin';
import { BROWSER_PREV_TAB } from './browserPrevTab';
import { BROWSER_RELOAD } from './browserReload';
import { BROWSER_REOPEN_TAB } from './browserReopenTab';
import { BROWSER_SEND_TO_AGENT } from './browserSendToAgent';
import { BROWSER_SHOW_TAB } from './browserShowTab';
import { BROWSER_TAKE_BACK } from './browserTakeBack';
import { isOffered } from '../../../shared/platform/isOffered';

const PANE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  BROWSER_OPEN_LINK,
  BROWSER_CLEAR_SITE,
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
  BROWSER_TAKE_BACK,
];

export const BROWSER_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  BROWSER_OPEN,
  ...(isOffered({ thing: 'browserPane' }) ? PANE_COMMANDS : []),
];
