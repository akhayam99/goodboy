import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';

type Params = Partial<Omit<ReminderEntry, 'id'>> & {
  readonly id: string;
};

export const noteEntryOf = ({ id, ...patch }: Params): ReminderEntry => ({
  id: brandId<ReminderId>({ value: id }),
  workspaceId: brandId<WorkspaceId>({ value: 'ws-harborline' }),
  kind: 'todo',
  text: 'Ask Robin about ledger-core',
  body: '',
  trigger: 'none',
  dueAt: null,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  repeatRule: null,
  createdAt: 1,
  ...patch,
});
