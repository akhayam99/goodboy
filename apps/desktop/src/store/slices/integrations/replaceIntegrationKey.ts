import type { WorkspaceId, WorkspaceIntegrationProvider } from '@goodboy/types';
import { integrationBindingReplaceSecret } from '../../../features/integrations/credentials';
import { integrationLabel } from '../../../shared/utils/integrationLabel';
import { toCommandError } from '../../../shared/lib/invokeCommand';
import { INTEGRATION_KEY_READS } from './integrationKeyReads';
import { keyFailureLineOf } from './keyFailureLineOf';
import { markIntegrationKey } from './markIntegrationKey';
import type { SliceDeps } from '../../slice-types';
import { verifyKey, type KeyBinding } from './verifyKey';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly provider: WorkspaceIntegrationProvider;
  readonly secret: string;
};

export const replaceIntegrationKey = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, provider, secret }: Params): Promise<void> => {
    const label = integrationLabel({ provider });
    const binding = (get().workspaceIntegrations[workspaceId] ?? [])
      .filter((candidate): candidate is KeyBinding => candidate.provider !== 'github')
      .find((candidate) => candidate.provider === provider && candidate.projectId === null);
    if (binding === undefined) {
      throw new Error(`${label} is not connected in this workspace.`);
    }
    const typed = secret.trim();
    if (typed === '') {
      throw new Error(`Paste the new ${label} key first.`);
    }
    const { credentialId } = binding;
    INTEGRATION_KEY_READS.cancel({ key: credentialId });
    try {
      await verifyKey({ binding, secret: typed });
    } catch (error) {
      throw new Error(keyFailureLineOf({ label, failure: toCommandError(error).failure }), {
        cause: error,
      });
    }
    try {
      await integrationBindingReplaceSecret({ workspaceId, provider, credentialId, secret: typed });
    } catch {
      throw new Error(`Couldn't save the key in your Mac's keychain. Try again.`);
    }
    INTEGRATION_KEY_READS.cancel({ key: credentialId });
    markIntegrationKey({ set, credentialId, status: 'works' });
  };
};
