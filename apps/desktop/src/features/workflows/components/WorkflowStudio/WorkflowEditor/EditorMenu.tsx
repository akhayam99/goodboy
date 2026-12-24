import { Copy, Trash2, Undo2 } from '@goodboy/ui/icons';
import { ICON_SIZE, OverflowMenu, type MenuItemEntry } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';

type Props = {
  readonly isDirty: boolean;
  readonly isDisabled: boolean;
  readonly onDuplicate: () => void;
  readonly onUndo: () => void;
  readonly onDelete: () => void;
};

export const EditorMenu = ({ isDirty, isDisabled, onDuplicate, onUndo, onDelete }: Props) => {
  const undoItem: MenuItemEntry = {
    kind: 'item',
    key: 'undo',
    label: 'Undo changes',
    icon: Undo2,
    onSelect: onUndo,
  };
  const entries: ReadonlyArray<MenuItemEntry> = [
    {
      kind: 'item',
      key: 'duplicate',
      label: 'Duplicate workflow',
      icon: Copy,
      onSelect: onDuplicate,
    },
    ...(isDirty ? [undoItem] : []),
    {
      kind: 'item',
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      isDestructive: true,
      onSelect: onDelete,
    },
  ];
  return (
    <OverflowMenu
      label="Workflow actions"
      disabled={isDisabled}
      trigger={<CONCEPT_ICONS.more size={ICON_SIZE.control} aria-hidden />}
      entries={entries}
    />
  );
};
