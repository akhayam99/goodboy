import type { ProviderId } from '@goodboy/types';
import type { ProviderConnectState } from '../../../../store/slices/providers/types';

export type AgentInstall =
  | { readonly kind: 'missing' }
  | { readonly kind: 'broken'; readonly detail: string | null }
  | {
      readonly kind: 'too-old';
      readonly minimum: string;
      readonly isUpdating: boolean;
      readonly failure: string | null;
    }
  | { readonly kind: 'ready' };

export type AgentProof = {
  readonly isSignedIn: boolean;
  readonly hasEnded: boolean;
  readonly isVerified: boolean;
  readonly identity: string | null;
  readonly plan: string | null;
  readonly weekLeft: number | null;
  readonly endsAt: string | null;
  readonly canWork: boolean;
};

export type AgentFacts = {
  readonly providerId: ProviderId;
  readonly label: string;
  readonly product: string;
  readonly install: AgentInstall;
  readonly installCommand: string | null;
  readonly willSignOutFirst: boolean;
  readonly connect: ProviderConnectState;
  readonly proof: AgentProof;
};
