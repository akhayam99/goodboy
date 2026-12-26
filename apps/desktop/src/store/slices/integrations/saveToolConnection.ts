import {
  brandId,
  type IntegrationBindingConfig,
  type IntegrationCredentialId,
  type WorkspaceId,
  type WorkspaceIntegrationProvider,
} from '@goodboy/types';
import { integrationBindingReplaceSecret } from '../../../features/integrations/credentials';
import type { SliceDeps } from '../../slice-types';
import { commitIntegrationConnection } from './commitIntegrationConnection';
import { INTEGRATION_KEY_READS } from './integrationKeyReads';
import { markIntegrationKey } from './markIntegrationKey';
import { storeToolSecret } from './storeToolSecret';
import { toolBindingOf } from './toolBindingOf';

export type ToolKey =
  | {
      readonly kind: 'new';
      readonly secret: string;
      readonly label: string;
      readonly account: string;
    }
  | { readonly kind: 'renew'; readonly secret: string }
  | { readonly kind: 'saved'; readonly credentialId: IntegrationCredentialId };

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly provider: WorkspaceIntegrationProvider;
  readonly config: IntegrationBindingConfig;
  readonly key: ToolKey;
};

export const saveToolConnection = ({ set, get }: SliceDeps) => {
  const save = async ({ workspaceId, provider, config, key }: Params): Promise<void> => {
    const base = { set, workspaceId, provider };
    if (key.kind === 'renew') {
      const existing = toolBindingOf({ state: get(), workspaceId, provider });
      if (existing === null) {
        throw new Error('The account was disconnected in the meantime.');
      }
      const { credentialId } = existing;
      INTEGRATION_KEY_READS.cancel({ key: credentialId });
      await commitIntegrationConnection({
        ...base,
        credentialId,
        config: { ...existing.config, ...config },
        newCredential: null,
        storeSecret: () =>
          integrationBindingReplaceSecret({
            workspaceId,
            provider,
            credentialId,
            secret: key.secret,
          }),
      });
      INTEGRATION_KEY_READS.cancel({ key: credentialId });
      markIntegrationKey({ set, credentialId, status: 'works' });
      return;
    }
    if (key.kind === 'saved') {
      const { credentialId } = key;
      INTEGRATION_KEY_READS.cancel({ key: credentialId });
      await commitIntegrationConnection({
        ...base,
        credentialId,
        config,
        newCredential: null,
        storeSecret: async () => undefined,
      });
      markIntegrationKey({ set, credentialId, status: 'works' });
      return;
    }
    const credentialId = brandId<IntegrationCredentialId>({ value: crypto.randomUUID() });
    await commitIntegrationConnection({
      ...base,
      credentialId,
      config,
      newCredential: { label: key.label, account: key.account },
      storeSecret: () => storeToolSecret({ provider, credentialId, secret: key.secret }),
    });
    markIntegrationKey({ set, credentialId, status: 'works' });
  };
  return async (params: Params): Promise<void> => {
    await save(params);
    const { workspaceId, provider: tool } = params;
    void get().meetToolNeeds({ workspaceId, tool });
  };
};
