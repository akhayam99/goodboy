import type { ReminderEntry } from '@goodboy/types';

export type NoteWords = Pick<ReminderEntry, 'text' | 'body'>;
