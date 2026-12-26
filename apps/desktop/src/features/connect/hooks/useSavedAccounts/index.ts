import { useShallow } from 'zustand/react/shallow';
import type {
  IntegrationCredential,
  IntegrationCredentialId,
  WorkspaceIntegrationProvider,
} from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Params = {
  readonly provider: WorkspaceIntegrationProvider;
  readonly heldId: IntegrationCredentialId | null;
};

export const useSavedAccounts = ({
  provider,
  heldId,
}: Params): ReadonlyArray<IntegrationCredential> =>
  useAppStore(
    useShallow((state) =>
      state.integrationCredentials.filter(
        (credential) => credential.provider === provider && credential.id !== heldId,
      ),
    ),
  );
