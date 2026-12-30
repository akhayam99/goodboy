import { Band, Button } from '@goodboy/ui';
import type { KeyBinding } from '../../../../store/slices/integrations/verifyKey';
import { toolAccountOf } from '../../model/toolAccountOf';
import { AccountRow } from './AccountRow';
import { ToolSection } from './ToolSection';

type Props = {
  readonly binding: KeyBinding;
  readonly keyLimit: string | null;
  readonly canRenew: boolean;
  readonly onRenew: () => void;
};

export const AccountSection = ({ binding, keyLimit, canRenew, onRenew }: Props) => {
  const account = toolAccountOf({ binding });
  return (
    <ToolSection label="Account">
      <Band variant="card">
        <AccountRow label="Connected as" primary={account.who} secondary={account.where} />
        <AccountRow
          label="Key"
          primary={account.keyKind}
          secondary={keyLimit}
          action={
            canRenew ? (
              <Button size="sm" variant="quiet" onClick={onRenew}>
                Renew
              </Button>
            ) : null
          }
        />
      </Band>
    </ToolSection>
  );
};
