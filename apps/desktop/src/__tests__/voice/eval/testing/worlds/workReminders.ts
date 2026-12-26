import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workSpokenOf } from './workSpokenOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly id: string;
  readonly text: string;
  readonly day: number;
};

const reminderOf = ({ workspaceId, id, text, day }: Params): ReminderEntry => ({
  id: brandId<ReminderId>({ value: id }),
  workspaceId,
  kind: 'reminder',
  text,
  body: '',
  trigger: 'time',
  dueAt: Date.UTC(2026, 11, day, 9, 0),
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  repeatRule: null,
  createdAt: Date.UTC(2026, 11, 15, 9, 0),
});

export const workReminders: WorldBuilder = ({ fx, evalCase, commandId }) => {
  if (!commandId.startsWith('reminder.')) {
    return null;
  }
  if (workSpokenOf({ evalCase, name: 'reminder' }) !== 'deploy') {
    return null;
  }
  const workspaceId = fx.workspace.id;
  return workCaseWorld({
    state: {
      captureEntries: [
        reminderOf({
          workspaceId,
          id: 'reminder-deploy',
          text: 'Announce the payments-api deploy',
          day: 23,
        }),
        reminderOf({
          workspaceId,
          id: 'reminder-harborline',
          text: 'Check the Harborline retry guard',
          day: 24,
        }),
      ],
    },
  });
};
