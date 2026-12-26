import type { IntegrationCredentialId } from '@goodboy/types';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly credentialId: IntegrationCredentialId;
};

export const noteKeySilence = ({ set, credentialId }: Params): void => {
  set((state) => {
    const held = state.integrationKeyChecks[credentialId];
    if (held === undefined) {
      return {};
    }
    return {
      integrationKeyChecks: {
        ...state.integrationKeyChecks,
        [credentialId]: { ...held, failedAt: Date.now() },
      },
    };
  });
};
