import { Button, Dialog, FormActions } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import type { WindowCloseCopy } from './windowCloseCopyOf';

type Props = {
  readonly copy: WindowCloseCopy;
  readonly isStopping: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
};

export const LeaveSheet = ({ copy, isStopping, onCancel, onConfirm }: Props) => (
  <Dialog
    open
    onClose={onCancel}
    title={copy.title}
    description={copy.description}
    size="sm"
    showClose={false}
    headerBordered={false}
  >
    <FormActions>
      <Button variant="quiet" size="sm" onClick={onCancel} disabled={isStopping}>
        Cancel
      </Button>
      <Button
        variant="danger"
        size="sm"
        isBusy={isStopping}
        busyLabel={NAMES.stopping}
        onClick={onConfirm}
      >
        {copy.confirmLabel}
      </Button>
    </FormActions>
  </Dialog>
);
