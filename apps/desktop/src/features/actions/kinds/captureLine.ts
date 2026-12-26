import { Clock, Pencil, Play, Trash2 } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { requestRename } from '../../../shared/utils/renameRequest';
import { snoozeTimesOf, type SnoozeTimes } from '../../calendar/reminders/snoozeTimesOf';
import { startSessionFromCapture } from '../../capture/startSessionFromCapture';
import type { ActionEnv, CaptureLineActionTarget, ObjectKindDefinition } from '../types';
import { captureLineObjectKey } from './captureLineObjectKey';

export type CaptureLineFacts = {
  readonly entry: ReminderEntry;
  readonly isCurrentWorkspace: boolean;
  readonly snooze: SnoozeTimes;
};

type SnoozeParams = {
  readonly facts: CaptureLineFacts;
  readonly env: ActionEnv;
  readonly until: number;
};

type FactsParams = {
  readonly facts: CaptureLineFacts;
};

const snooze = async ({ facts, env, until }: SnoozeParams): Promise<'unchanged' | undefined> => {
  const result = await env.getState().snoozeCapture({
    workspaceId: facts.entry.workspaceId,
    entryId: facts.entry.id,
    snoozedUntil: until,
  });
  return result.isOk ? undefined : 'unchanged';
};

const isSnoozable = ({ facts }: FactsParams): boolean =>
  facts.entry.kind !== 'note' && facts.entry.doneAt === null;

export const CAPTURE_LINE_KIND: ObjectKindDefinition<CaptureLineActionTarget, CaptureLineFacts> = {
  noun: 'line',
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
      label: 'Snooze 1 hour',
      icon: Clock,
      group: 'act',
      isUndoable: true,
      when: ({ facts }) => isSnoozable({ facts }),
      run: ({ facts, env }) => snooze({ facts, env, until: facts.snooze.inAnHour }),
    },
    {
      id: 'captureLine.snoozeTomorrow',
      label: ({ facts }) =>
        `Snooze to ${facts.snooze.nextMorningName} ${formatClock({ at: facts.snooze.nextMorning })}`,
      icon: Clock,
      group: 'act',
      isUndoable: true,
      when: ({ facts }) => isSnoozable({ facts }),
      run: ({ facts, env }) => snooze({ facts, env, until: facts.snooze.nextMorning }),
    },
    {
      id: 'captureLine.edit',
      label: 'Edit',
      icon: Pencil,
      group: 'act',
      isUndoable: true,
      when: () => true,
      run: ({ facts, env }) => {
        requestRename({
          objectKey: captureLineObjectKey({ entryId: facts.entry.id }),
          anchorKey: env.anchorKey,
        });
      },
    },
    {
      id: 'captureLine.startSession',
      label: 'Start a session',
      icon: Play,
      group: 'next',
      when: ({ facts }) => facts.isCurrentWorkspace && facts.entry.kind !== 'note',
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
