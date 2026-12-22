import { Button, Notice } from '@goodboy/ui';
import { usePressed } from '../../../../../shared/hooks/usePressed';
import type { PendingPairing } from '../../../bridge';

type DecideParams = {
  readonly id: string;
  readonly isAllowed: boolean;
};

type Props = {
  readonly pending: PendingPairing;
  readonly isBusy: boolean;
  readonly onDecide: (params: DecideParams) => Promise<void>;
};

export const PairingRequest = ({ pending, isBusy, onDecide }: Props) => {
  const pressed = usePressed();
  return (
    <Notice
      tone="warning"
      placement="inline"
      role="alert"
      title="An iPhone wants to pair"
      body={
        <>
          {pending.name} scanned your code. Allow only if your iPhone shows{' '}
          <span className="text-ui text-foreground tabular-nums">{pending.code}</span>.
        </>
      }
      actions={
        <>
          <Button
            variant="primary"
            size="sm"
            disabled={isBusy}
            isBusy={pressed.pressedKey === 'allow'}
            onClick={() =>
              void pressed.press({
                key: 'allow',
                task: () => onDecide({ id: pending.id, isAllowed: true }),
              })
            }
          >
            Allow
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={isBusy}
            isBusy={pressed.pressedKey === 'deny'}
            onClick={() =>
              void pressed.press({
                key: 'deny',
                task: () => onDecide({ id: pending.id, isAllowed: false }),
              })
            }
          >
            Deny
          </Button>
        </>
      }
    />
  );
};
