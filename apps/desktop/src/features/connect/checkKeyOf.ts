import { brandId, type IntegrationCredentialId } from '@goodboy/types';
import type { ConnectKey } from './connectKey';

type Params = {
  readonly key: ConnectKey;
};

type CheckKey = {
  readonly credentialId: IntegrationCredentialId;
  readonly secret: string | null;
};

export const checkKeyOf = ({ key }: Params): CheckKey =>
  key.kind === 'saved'
    ? { credentialId: key.credentialId, secret: null }
    : {
        credentialId: brandId<IntegrationCredentialId>({ value: crypto.randomUUID() }),
        secret: key.secret,
      };
