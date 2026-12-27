import type { ReminderEntry } from '@goodboy/types';
import { missedRepeatsOf } from './missedRepeatsOf';
import type { RepeatRule } from './repeatRule';
import { repeatRuleOf } from './repeatRuleOf';

type Params = {
  readonly entry: Pick<ReminderEntry, 'dueAt' | 'repeatRule'>;
  readonly now: number;
};

export type RepeatState = Readonly<{
  rule: RepeatRule;
  at: number;
  missed: number;
}>;

export const repeatStateOf = ({ entry, now }: Params): RepeatState | null => {
  const { dueAt, repeatRule } = entry;
  const rule = repeatRuleOf({ value: repeatRule });
  if (rule === null || dueAt === null) {
    return null;
  }
  if (dueAt > now) {
    return { rule, at: dueAt, missed: 0 };
  }
  const { newestAt, count } = missedRepeatsOf({ rule, dueAt, now });
  return { rule, at: newestAt, missed: count };
};
