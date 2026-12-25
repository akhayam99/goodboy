import type { IntegrationCredentialId } from '@goodboy/types';
import type { IntegrationKeyStatus } from './state';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly credentialId: IntegrationCredentialId;
  readonly status: IntegrationKeyStatus;
};

export const markIntegrationKey = ({ set, credentialId, status }: Params): void => {
  set((state) => ({
    integrationKeyChecks: {
      ...state.integrationKeyChecks,
      [credentialId]: { status, checkedAt: Date.now() },
    },
  }));
};
