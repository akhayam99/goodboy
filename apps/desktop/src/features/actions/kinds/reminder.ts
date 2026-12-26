import { CircleCheck, Clock, SquareArrowOutUpRight } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { openReminderOwner } from '../../calendar/reminders/openReminderOwner';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { reminderOwnerOf, type ReminderOwner } from '../../calendar/reminders/reminderOwnerOf';
import { snoozeTimesOf, type SnoozeTimes } from '../../calendar/reminders/snoozeTimesOf';
import type { ActionEnv, ObjectKindDefinition, ReminderActionTarget } from '../types';
import { SPOKEN_TOMORROW } from './SPOKEN_TOMORROW';

export type ReminderFacts = ReminderOwner & {
  readonly workspaceId: WorkspaceId;
  readonly snooze: SnoozeTimes;
};

type SnoozeParams = {
  readonly facts: ReminderFacts;
  readonly env: ActionEnv;
  readonly until: number;
};

const snooze = async ({ facts, env, until }: SnoozeParams): Promise<'unchanged' | undefined> => {
  const result = await env.getState().snoozeCapture({
    workspaceId: facts.workspaceId,
    entryId: facts.reminder.id,
    snoozedUntil: until,
  });
  return result.isOk ? undefined : 'unchanged';
};

export const REMINDER_KIND: ObjectKindDefinition<ReminderActionTarget, ReminderFacts> = {
  noun: 'reminder',
  facts: ({ state, target }) => {
    const reminder = state.captureEntries.find(
      (candidate) =>
        candidate.id === target.reminderId && candidate.workspaceId === target.workspaceId,
    );
    if (reminder === undefined || reminder.doneAt !== null) {
      return null;
    }
    return {
      ...reminderOwnerOf({ state, reminder }),
      workspaceId: target.workspaceId,
      snooze: snoozeTimesOf({ now: Date.now() }),
    };
  },
  actions: [
    {
      id: 'reminder.open',
      label: 'Open',
      icon: SquareArrowOutUpRight,
      group: 'open',
      placement: 'palette',
      when: () => true,
      run: ({ facts }) => openReminderOwner({ owner: facts }),
    },
    {
      id: 'reminder.snoozeHour',
      label: 'Snooze 1 hour',
      icon: Clock,
      group: 'act',
      when: () => true,
      run: ({ facts, env }) => snooze({ facts, env, until: facts.snooze.inAnHour }),
    },
    {
      id: 'reminder.snoozeTomorrow',
      label: ({ facts }) =>
        `Snooze until ${facts.snooze.nextMorningName} ${formatClock({ at: facts.snooze.nextMorning })}`,
      icon: Clock,
      group: 'act',
      when: () => true,
      run: ({ facts, env, choice }) =>
        snooze({
          facts,
          env,
          until:
            choice === SPOKEN_TOMORROW ? facts.snooze.tomorrowMorning : facts.snooze.nextMorning,
        }),
    },
    {
      id: 'reminder.markDone',
      label: 'Mark done',
      icon: CircleCheck,
      group: 'next',
      isUndoable: true,
      when: () => true,
      run: async ({ facts, env }) => {
        const result = await env.getState().markCaptureDone({
          workspaceId: facts.workspaceId,
          entryId: facts.reminder.id,
        });
        return result.isOk ? undefined : 'unchanged';
      },
    },
  ],
};
