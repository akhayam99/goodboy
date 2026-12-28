import type { FastEntry } from '../fastTypes';
import { AGENT_LEAD_PATTERNS } from './agentLeadPatterns';
import { ASK_PATTERNS } from './askPatterns';
import { BROWSER_PATTERNS } from './browserPatterns';
import { CONNECTION_PATTERNS } from './connectionPatterns';
import { CURRENT_PATTERNS } from './currentPatterns';
import { NAV_PATTERNS } from './navPatterns';
import { POINT_BACK_PATTERNS } from './pointBackPatterns';
import { PULL_REQUEST_PATTERNS } from './pullRequestPatterns';
import { REPLY_PATTERNS } from './replyPatterns';
import { REVIEW_PATTERNS } from './reviewPatterns';
import { SESSION_PATTERNS } from './sessionPatterns';
import { TERMINAL_LOOK_PATTERNS } from './terminalLookPatterns';
import { WORK_BOARD_PATTERNS } from './workBoardPatterns';
import { WORK_OBJECT_PATTERNS } from './workObjectPatterns';

export const FAST_ENTRIES: ReadonlyArray<FastEntry> = [
  ...NAV_PATTERNS,
  ...SESSION_PATTERNS,
  ...CURRENT_PATTERNS,
  ...AGENT_LEAD_PATTERNS,
  ...TERMINAL_LOOK_PATTERNS,
  ...PULL_REQUEST_PATTERNS,
  ...REPLY_PATTERNS,
  ...REVIEW_PATTERNS,
  ...ASK_PATTERNS,
  ...POINT_BACK_PATTERNS,
  ...CONNECTION_PATTERNS,
  ...BROWSER_PATTERNS,
  ...WORK_BOARD_PATTERNS,
  ...WORK_OBJECT_PATTERNS,
];
