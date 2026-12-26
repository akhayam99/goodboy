import { CircleCheck, Clock, Pencil, Play, Trash2 } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { snoozeTimesOf, type SnoozeTimes } from '../../calendar/reminders/snoozeTimesOf';
import { moveNote } from '../../capture/moveNote';
import { startSessionFromCapture } from '../../capture/startSessionFromCapture';
import type { CaptureLineActionTarget, ObjectKindDefinition } from '../types';

export type CaptureLineFacts = {
  readonly entry: ReminderEntry;
  readonly isCurrentWorkspace: boolean;
  readonly snooze: SnoozeTimes;
};

type SnoozeParams = {
  readonly facts: CaptureLineFacts;
  readonly until: number;
};

type FactsParams = {
  readonly facts: CaptureLineFacts;
};

const snooze = async ({ facts, until }: SnoozeParams): Promise<'unchanged' | undefined> => {
  const result = await moveNote({ entry: facts.entry, at: until });
  return result.isOk ? undefined : 'unchanged';
};

const isSnoozable = ({ facts }: FactsParams): boolean =>
  facts.entry.doneAt === null &&
  (facts.entry.dueAt !== null || facts.entry.trigger === 'none' || facts.entry.trigger === 'time');

export const CAPTURE_LINE_KIND: ObjectKindDefinition<CaptureLineActionTarget, CaptureLineFacts> = {
  noun: 'note',
  facts: ({ state, target }) => {
    const entry = state.captureEntries.find(
      (candidate) =>
        candidate.id === target.entryId && candidate.workspaceId === target.workspaceId,
    );
    if (entry === undefined) {
      return null;
    }
    return {
      entry,
      isCurrentWorkspace: state.currentWorkspaceId === entry.workspaceId,
      snooze: snoozeTimesOf({ now: Date.now() }),
    };
  },
  actions: [
    {
      id: 'captureLine.snoozeHour',
      label: 'Remind me in an hour',
      icon: Clock,
      group: 'act',
      isUndoable: true,
      when: ({ facts }) => isSnoozable({ facts }),
      run: ({ facts }) => snooze({ facts, until: facts.snooze.inAnHour }),
    },
    {
      id: 'captureLine.snoozeTomorrow',
      label: ({ facts }) =>
        `Remind me ${facts.snooze.nextMorningName} at ${formatClock({ at: facts.snooze.nextMorning })}`,
      icon: Clock,
      group: 'act',
      isUndoable: true,
      when: ({ facts }) => isSnoozable({ facts }),
      run: ({ facts }) => snooze({ facts, until: facts.snooze.nextMorning }),
    },
    {
      id: 'captureLine.open',
      label: 'Open',
      icon: Pencil,
      group: 'open',
      when: () => true,
      run: ({ facts, env }) => env.getState().openNotes({ entryId: facts.entry.id }),
    },
    {
      id: 'captureLine.done',
      label: ({ facts }) => (facts.entry.doneAt === null ? 'Done' : 'Not done'),
      icon: CircleCheck,
      group: 'act',
      isUndoable: true,
      when: () => true,
      run: async ({ facts, env }) => {
        const target = { workspaceId: facts.entry.workspaceId, entryId: facts.entry.id };
        const result =
          facts.entry.doneAt === null
            ? await env.getState().markCaptureDone(target)
            : await env.getState().reopenCapture(target);
        return result.isOk ? undefined : 'unchanged';
      },
    },
    {
      id: 'captureLine.startSession',
      label: 'Start a session',
      icon: Play,
      group: 'act',
      when: ({ facts }) => facts.isCurrentWorkspace,
      run: ({ facts }) => startSessionFromCapture({ entry: facts.entry }),
    },
    {
      id: 'captureLine.delete',
      label: 'Delete',
      icon: Trash2,
      group: 'danger',
      isUndoable: true,
      when: () => true,
      run: async ({ facts, env }) => {
        const result = await env.getState().deleteCapture({
          workspaceId: facts.entry.workspaceId,
          entryId: facts.entry.id,
        });
        return result.isOk ? undefined : 'unchanged';
      },
    },
  ],
};
