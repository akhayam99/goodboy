import type { ReminderEntry } from '@goodboy/types';
import { formatClock } from '../../shared/utils/time/formatClock';
import { formatDayMonth } from '../../shared/utils/time/formatDayMonth';
import { formatWeekday } from '../../shared/utils/time/formatWeekday';
import { dayStartOf } from './dayStartOf';
import { pullRequestOfReminderId } from './reminders/pullRequestOfReminderId';

type Params = {
  readonly reminder: ReminderEntry;
  readonly now: number;
};

type DayParams = {
  readonly at: number;
  readonly now: number;
};

type GreenParams = {
  readonly reminder: ReminderEntry;
};

const dayWordOf = ({ at, now }: DayParams): string => {
  const day = dayStartOf({ at });
  if (day === dayStartOf({ at: now })) {
    return 'Today';
  }
  if (day === dayStartOf({ at: now, dayOffset: 1 })) {
    return 'Tomorrow';
  }
  return `${formatWeekday({ at, isShort: true })} ${formatDayMonth({ at })}`;
};

const greenWordOf = ({ reminder }: GreenParams): string => {
  const { target } = reminder;
  const pr = target?.kind === 'pull_request' ? pullRequestOfReminderId({ id: target.id }) : null;
  return pr === null ? 'When CI is green' : `When CI is green on #${pr.prNumber}`;
};

export const reminderWhenOf = ({ reminder, now }: Params): string => {
  switch (reminder.trigger) {
    case 'ci_green':
      return greenWordOf({ reminder });
    case 'agent_done':
      return 'When the agent is done';
    case 'call_end':
      return 'When the call ends';
    case 'time': {
      const at = reminder.snoozedUntil ?? reminder.dueAt;
      return at === null ? '' : `${dayWordOf({ at, now })} ${formatClock({ at })}`;
    }
    case 'none':
      return '';
    default: {
      const unreachable: never = reminder.trigger;
      return unreachable;
    }
  }
};
