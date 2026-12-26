import type { AnyVoiceCommand } from '../voiceCommand';
import { ASK_BUDGET } from './askBudget';
import { ASK_HAPPENED } from './askHappened';
import { HELP_ASK } from './helpAsk';
import { ASK_LAST_CHANGE } from './askLastChange';
import { ASK_MY_TASKS } from './askMyTasks';
import { ASK_NEEDS_ME } from './askNeedsMe';
import { ASK_NEXT_MOVE } from './askNextMove';
import { ASK_PR_CHECKS } from './askPrChecks';
import { ASK_RUNNING } from './askRunning';
import { ASK_STATUS } from './askStatus';
import { ASK_TODAY } from './askToday';

export const ASK_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  ASK_MY_TASKS,
  ASK_NEEDS_ME,
  ASK_NEXT_MOVE,
  ASK_STATUS,
  ASK_PR_CHECKS,
  ASK_RUNNING,
  ASK_TODAY,
  ASK_BUDGET,
  ASK_LAST_CHANGE,
  ASK_HAPPENED,
  HELP_ASK,
];
