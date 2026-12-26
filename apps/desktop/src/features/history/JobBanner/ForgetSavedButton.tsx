import { Archive } from '@goodboy/ui/icons';
import { Button, ConfirmPopover, ICON_SIZE } from '@goodboy/ui';
import { actionIntentOf } from '../../actions/actionIntentOf';

type Props = {
  readonly isBusy: boolean;
  readonly onConfirm: () => void;
};

export const ForgetSavedButton = ({ isBusy, onConfirm }: Props) => (
  <ConfirmPopover
    role="alert"
    icon={<Archive size={ICON_SIZE.control} aria-hidden />}
    title="Forget the saved files?"
    description="They stay in the stash, with a safety copy for 14 days."
    confirmLabel="Forget saved files"
    isBusy={isBusy}
    align="start"
    onConfirm={onConfirm}
    trigger={({ isArmed, arm }) => (
      <Button
        intent={actionIntentOf({ verb: 'forget saved files' })}
        size="sm"
        variant="ghost"
        aria-expanded={isArmed}
        aria-haspopup="dialog"
        isBusy={isBusy}
        onClick={arm}
      >
        Forget saved files
      </Button>
    )}
  />
);
