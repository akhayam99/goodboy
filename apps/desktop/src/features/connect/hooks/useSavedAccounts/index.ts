import { useShallow } from 'zustand/react/shallow';
import type {
  IntegrationCredential,
  IntegrationCredentialId,
  IntegrationBindingProvider,
} from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Params = {
  readonly provider: IntegrationBindingProvider;
  readonly heldId: IntegrationCredentialId | null;
};

export const useSavedAccounts = ({
  provider,
  heldId,
}: Params): ReadonlyArray<IntegrationCredential> =>
  useAppStore(
    useShallow((state) =>
      state.integrationCredentials.filter(
        (credential) =>
          provider !== 'github' && credential.provider === provider && credential.id !== heldId,
      ),
    ),
  );
