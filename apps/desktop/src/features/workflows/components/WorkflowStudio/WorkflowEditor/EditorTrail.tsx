import { Check, Copy, Trash2, Undo2 } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, OverflowMenu, type MenuItemEntry } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { StudioTrail } from '../../../../../shared/components/StudioShell/StudioTrail';
import { workflowsTrailHead } from '../workflowsTrailHead';
import type { SaveStatus } from '../../WorkflowsPanel/useWorkflowEditor';

type Props = {
  readonly name: string;
  readonly workspaceName: string;
  readonly onOpenWorkspace: () => void;
  readonly saveStatus: SaveStatus;
  readonly isSavedWorkflow: boolean;
  readonly isDirty: boolean;
  readonly disabled: boolean;
  readonly onBack: () => void;
  readonly onDuplicate: () => void;
  readonly onUndo: () => void;
  readonly onDelete: () => void;
};

const STATUS_LABEL: Record<SaveStatus, string> = {
  saving: 'Saving',
  saved: 'Saved',
  unsaved: 'Not saved yet',
};

export const EditorTrail = ({
  name,
  workspaceName,
  onOpenWorkspace,
  saveStatus,
  isSavedWorkflow,
  isDirty,
  disabled,
  onBack,
  onDuplicate,
  onUndo,
  onDelete,
}: Props) => {
  const duplicateItem: MenuItemEntry = {
    kind: 'item',
    key: 'duplicate',
    label: 'Duplicate workflow',
    icon: Copy,
    onSelect: onDuplicate,
  };
  const undoItem: MenuItemEntry = {
    kind: 'item',
    key: 'undo',
    label: 'Undo changes',
    icon: Undo2,
    onSelect: onUndo,
  };
  const deleteItem: MenuItemEntry = {
    kind: 'item',
    key: 'delete',
    label: isSavedWorkflow ? 'Delete' : 'Discard',
    icon: Trash2,
    isDestructive: true,
    onSelect: onDelete,
  };
  const candidates: ReadonlyArray<MenuItemEntry | null> = [
    isSavedWorkflow ? duplicateItem : null,
    isSavedWorkflow && isDirty ? undoItem : null,
    isSavedWorkflow ? deleteItem : null,
  ];
  const entries = candidates.filter((entry): entry is MenuItemEntry => entry !== null);

  return (
    <StudioTrail
      segments={[
        ...workflowsTrailHead({ workspaceName, onOpenWorkspace, onOpenList: onBack }),
        {
          id: 'workflow',
          label: !isSavedWorkflow
            ? 'New workflow'
            : name.trim() === ''
              ? 'Untitled workflow'
              : name.trim(),
          icon: CONCEPT_ICONS.workflows,
        },
      ]}
      accessory={
        !isSavedWorkflow ? null : (
          <>
            <span
              role="status"
              className="inline-flex shrink-0 items-center gap-1 text-meta text-faint-foreground"
            >
              {saveStatus === 'saved' ? <Check size={ICON_SIZE.row} aria-hidden /> : null}
              {STATUS_LABEL[saveStatus]}
            </span>
            {entries.length > 1 ? (
              <OverflowMenu
                label="Workflow actions"
                disabled={disabled}
                align="left"
                trigger={<CONCEPT_ICONS.more size={ICON_SIZE.control} aria-hidden />}
                entries={entries}
              />
            ) : (
              <Button size="sm" variant="ghost-danger" disabled={disabled} onClick={onDelete}>
                {deleteItem.label}
              </Button>
            )}
          </>
        )
      }
    />
  );
};
