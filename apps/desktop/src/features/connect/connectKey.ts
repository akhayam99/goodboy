import type { IntegrationCredentialId } from '@goodboy/types';

export type ConnectKey =
  | { readonly kind: 'typed'; readonly secret: string }
  | { readonly kind: 'saved'; readonly credentialId: IntegrationCredentialId };
