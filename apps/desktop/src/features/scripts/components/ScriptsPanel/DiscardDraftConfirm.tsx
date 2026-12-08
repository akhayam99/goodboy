import type { ReactNode } from 'react';
import { FileWarning } from '@goodboy/ui/icons';
import { ConfirmPopover, ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly isOpen: boolean;
  readonly onSave: () => void;
  readonly onDiscard: () => void;
  readonly onCancel: () => void;
  readonly trigger: () => ReactNode;
};

export const DiscardDraftConfirm = ({ isOpen, onSave, onDiscard, onCancel, trigger }: Props) => (
  <ConfirmPopover
    role="alert"
    icon={<FileWarning size={ICON_SIZE.row} aria-hidden />}
    title="Unsaved changes"
    description="Save or discard your edits."
    confirmLabel="Discard"
    cancelLabel="Keep editing"
    isOpen={isOpen}
    onConfirm={onDiscard}
    onCancel={onCancel}
    altAction={{ label: 'Save', onClick: onSave }}
    trigger={trigger}
  />
);
