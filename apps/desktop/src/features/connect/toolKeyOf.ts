import type { ToolKey } from '../../store/slices/integrations/saveToolConnection';
import type { ConnectKey } from './connectKey';

type Params = {
  readonly key: ConnectKey;
  readonly isSameAccount: boolean;
  readonly label: string;
  readonly account: string;
};

export const toolKeyOf = ({ key, isSameAccount, label, account }: Params): ToolKey => {
  if (key.kind === 'saved') {
    return { kind: 'saved', credentialId: key.credentialId };
  }
  return isSameAccount
    ? { kind: 'renew', secret: key.secret }
    : { kind: 'new', secret: key.secret, label, account };
};
