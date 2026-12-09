import { Copy, Trash2 } from '@goodboy/ui/icons';
import type { MeetingActionTarget, ObjectKindDefinition } from '../types';

export type MeetingFacts = {
  readonly markdownOf: () => string;
  readonly onDelete: () => void;
};

export const MEETING_KIND: ObjectKindDefinition<MeetingActionTarget, MeetingFacts> = {
  noun: 'meeting',
  facts: ({ target }) => ({ markdownOf: target.markdownOf, onDelete: target.onDelete }),
  actions: [
    {
      id: 'meeting.copy',
      label: 'Copy meeting',
      icon: Copy,
      group: 'copy',
      when: () => true,
      run: ({ facts, env }) => env.copyText({ text: facts.markdownOf() }),
    },
    {
      id: 'meeting.delete',
      label: 'Delete transcript',
      icon: Trash2,
      group: 'danger',
      isUndoable: true,
      when: () => true,
      run: ({ facts }) => facts.onDelete(),
    },
  ],
};
