import type { FastEntry } from '../fastTypes';
import { AGENT_LEAD_PATTERNS } from './agentLeadPatterns';
import { ASK_PATTERNS } from './askPatterns';
import { CURRENT_PATTERNS } from './currentPatterns';
import { NAV_PATTERNS } from './navPatterns';
import { SESSION_PATTERNS } from './sessionPatterns';
import { TERMINAL_LOOK_PATTERNS } from './terminalLookPatterns';

export const FAST_ENTRIES: ReadonlyArray<FastEntry> = [
  ...NAV_PATTERNS,
  ...SESSION_PATTERNS,
  ...CURRENT_PATTERNS,
  ...AGENT_LEAD_PATTERNS,
  ...TERMINAL_LOOK_PATTERNS,
  ...ASK_PATTERNS,
];
