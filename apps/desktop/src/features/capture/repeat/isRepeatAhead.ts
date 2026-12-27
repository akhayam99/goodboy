import type { ReminderEntry } from '@goodboy/types';
import { captureAtOf } from '../captureAtOf';
import { repeatRuleOf } from './repeatRuleOf';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export const isRepeatAhead = ({ entry, now }: Params): boolean => {
  const at = captureAtOf({ entry, now });
  return repeatRuleOf({ value: entry.repeatRule }) !== null && at !== null && at > now;
};
