import { KeyRound } from '@goodboy/ui/icons';
import { Button, Notice } from '@goodboy/ui';

type Props = {
  readonly onAdd: () => void;
  readonly onDismiss: () => void;
};

export const BrowserPasskeyOffer = ({ onAdd, onDismiss }: Props) => (
  <div className="px-2">
    <Notice
      tone="info"
      placement="banner"
      role="status"
      icon={KeyRound}
      title="Use Touch ID here next time."
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
          <Button variant="secondary" size="sm" onClick={onAdd}>
            Add passkey
          </Button>
        </>
      }
    />
  </div>
);
