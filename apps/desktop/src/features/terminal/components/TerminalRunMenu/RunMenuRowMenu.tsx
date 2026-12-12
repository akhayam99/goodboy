import { Pencil, Trash2 } from '@goodboy/ui/icons';
import { OverflowMenu, type MenuEntry } from '@goodboy/ui';

type Props = {
  readonly name: string;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
};

export const RunMenuRowMenu = ({ name, onEdit, onDelete }: Props) => {
  const entries: ReadonlyArray<MenuEntry> = [
    { kind: 'item', key: 'edit', label: 'Edit command', icon: Pencil, onSelect: onEdit },
    {
      kind: 'item',
      key: 'delete',
      label: 'Delete command',
      icon: Trash2,
      isDestructive: true,
      confirm: {
        title: `Delete ${name}?`,
        description: 'The command leaves the saved commands of this project.',
        confirmLabel: 'Delete command',
        role: 'danger',
      },
      onSelect: onDelete,
    },
  ];
  return <OverflowMenu entries={entries} label={`More actions for ${name}`} size="compact" />;
};
