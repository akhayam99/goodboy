import type { ProviderId } from '@goodboy/types';

export type SetupTarget =
  | { readonly kind: 'accounts' }
  | { readonly kind: 'agent'; readonly providerId: ProviderId }
  | { readonly kind: 'keys' }
  | { readonly kind: 'key'; readonly providerId: ProviderId };
