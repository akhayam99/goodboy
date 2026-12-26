import type { IntegrationCredentialId } from '@goodboy/types';
import type { ToolKey } from '../../store/slices/integrations/saveToolConnection';
import type { ConnectKey } from './connectKey';

type Params = {
  readonly key: ConnectKey;
  readonly isSameAccount: boolean;
  readonly heldId: IntegrationCredentialId | null;
  readonly label: string;
  readonly account: string;
};

export const toolKeyOf = ({ key, isSameAccount, heldId, label, account }: Params): ToolKey => {
  if (key.kind === 'saved') {
    return { kind: 'saved', credentialId: key.credentialId, replacesId: heldId };
  }
  return isSameAccount && heldId !== null
    ? { kind: 'renew', secret: key.secret, credentialId: heldId }
    : { kind: 'new', secret: key.secret, label, account, replacesId: heldId };
};
