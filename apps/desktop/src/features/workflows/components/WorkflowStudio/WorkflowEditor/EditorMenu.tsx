import { ObjectOverflowMenu } from '../../../../actions/ObjectOverflowMenu';

type Props = {
  readonly isDirty: boolean;
  readonly isDisabled: boolean;
  readonly onDuplicate: () => void;
  readonly onUndo: () => void;
  readonly onDelete: () => Promise<void>;
};

export const EditorMenu = ({ isDirty, isDisabled, onDuplicate, onUndo, onDelete }: Props) => (
  <ObjectOverflowMenu
    label="Workflow actions"
    size="control"
    disabled={isDisabled}
    target={{
      kind: 'workflow',
      facts: { onStart: null, onDuplicate, onUndoChanges: isDirty ? onUndo : null, onDelete },
    }}
  />
);
