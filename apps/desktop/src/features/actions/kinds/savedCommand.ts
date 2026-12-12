import { Pencil, Trash2 } from '@goodboy/ui/icons';
import type { ObjectKindDefinition, SavedCommandActionTarget } from '../types';

export type SavedCommandFacts = {
  readonly name: string;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
};

export const SAVED_COMMAND_KIND: ObjectKindDefinition<SavedCommandActionTarget, SavedCommandFacts> =
  {
    noun: 'command',
    facts: ({ target }) => ({
      name: target.name,
      onEdit: target.onEdit,
      onDelete: target.onDelete,
    }),
    actions: [
      {
        id: 'savedCommand.edit',
        label: 'Edit command',
        icon: Pencil,
        group: 'act',
        when: () => true,
        run: ({ facts }) => facts.onEdit(),
      },
      {
        id: 'savedCommand.delete',
        label: 'Delete command',
        icon: Trash2,
        group: 'danger',
        when: () => true,
        confirm: ({ facts }) => ({
          title: `Delete ${facts.name}?`,
          description: 'The command leaves the saved commands of this project.',
          confirmLabel: 'Delete command',
          role: 'danger',
        }),
        run: ({ facts }) => facts.onDelete(),
      },
    ],
  };
