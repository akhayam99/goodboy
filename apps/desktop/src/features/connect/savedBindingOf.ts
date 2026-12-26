import { listIntegrationBindingsForCredential } from '@goodboy/db/integration-binding';
import type { IntegrationBinding, IntegrationCredentialId } from '@goodboy/types';
import { tauriDatabase } from '../../shared/lib/db';

type Params<P extends IntegrationBinding['provider']> = {
  readonly provider: P;
  readonly credentialId: IntegrationCredentialId;
};

export const savedBindingOf = async <P extends IntegrationBinding['provider']>({
  provider,
  credentialId,
}: Params<P>): Promise<Extract<IntegrationBinding, { readonly provider: P }> | null> => {
  const bindings = await listIntegrationBindingsForCredential({
    db: tauriDatabase,
    credentialId,
  }).catch((): ReadonlyArray<IntegrationBinding> => []);
  return (
    bindings.find(
      (binding): binding is Extract<IntegrationBinding, { readonly provider: P }> =>
        binding.provider === provider,
    ) ?? null
  );
};
