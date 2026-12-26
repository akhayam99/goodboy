import type { IntegrationCredentialId, WorkspaceId } from '@goodboy/types';
import { integrationCredentialHasSecret } from '../../../features/integrations/credentials';
import { toCommandError } from '../../../shared/lib/invokeCommand';
import { integrationLabel } from '../../../shared/utils/integrationLabel';
import type { SliceDeps } from '../../slice-types';
import { checkFailureLineOf } from './checkFailureLineOf';
import { INTEGRATION_KEY_READS } from './integrationKeyReads';
import { markIntegrationKey } from './markIntegrationKey';
import type { IntegrationKeyStatus } from './state';
import { verifyKey, type KeyBinding } from './verifyKey';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly credentialId: IntegrationCredentialId;
};

type StatusParams = {
  readonly failureKind: string | null;
  readonly previous: IntegrationKeyStatus | null;
};

const statusAfterFailure = ({ failureKind, previous }: StatusParams): IntegrationKeyStatus => {
  if (failureKind === 'denied' || failureKind === 'not_found') {
    return 'works';
  }
  return previous === null || previous === 'missing' ? 'unanswered' : previous;
};

export const checkIntegrationKey = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, credentialId }: Params): Promise<void> => {
    const binding = (get().workspaceIntegrations[workspaceId] ?? []).find(
      (candidate): candidate is KeyBinding =>
        candidate.provider !== 'github' && candidate.credentialId === credentialId,
    );
    if (binding === undefined) {
      return;
    }
    const claim = INTEGRATION_KEY_READS.claim({ key: credentialId });
    try {
      const isPresent = await integrationCredentialHasSecret({ credentialId });
      if (!claim.isCurrent()) {
        return;
      }
      if (!isPresent) {
        markIntegrationKey({ set, credentialId, status: 'missing' });
        return;
      }
    } catch (error) {
      if (claim.isCurrent()) {
        throw error;
      }
      return;
    }
    try {
      await verifyKey({ binding, secret: null });
    } catch (error) {
      if (!claim.isCurrent()) {
        return;
      }
      const { failure } = toCommandError(error);
      if (failure?.kind === 'bad_credentials') {
        markIntegrationKey({ set, credentialId, status: 'refused' });
        return;
      }
      const previous = get().integrationKeyChecks[credentialId]?.status ?? null;
      const status = statusAfterFailure({ failureKind: failure?.kind ?? null, previous });
      if (status !== previous) {
        markIntegrationKey({ set, credentialId, status });
      }
      throw new Error(
        checkFailureLineOf({
          label: integrationLabel({ provider: binding.provider }),
          failure,
          hasAnswer: status === previous && previous !== 'unanswered',
        }),
        { cause: error },
      );
    }
    if (claim.isCurrent()) {
      markIntegrationKey({ set, credentialId, status: 'works' });
      void get().refreshViewerIdentity({ workspaceId });
    }
  };
};
