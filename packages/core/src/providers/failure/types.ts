import type { ProviderId } from '@goodboy/types';
import type { READ_ONLY_UNHELD_REASONS } from './READ_ONLY_UNHELD_REASONS';

export type ModelUnavailableAction = 'enable_max_mode' | 'choose_supported_model';

export type ReadOnlyUnheldReason = (typeof READ_ONLY_UNHELD_REASONS)[number];

export type ProviderErrorClassification =
  | { readonly kind: 'authentication' }
  | {
      readonly kind: 'model_not_available';
      readonly model: string;
      readonly action: ModelUnavailableAction;
      readonly isAccountWide?: boolean;
    }
  | {
      readonly kind: 'cli_too_old';
      readonly installedVersion: string | null;
      readonly requiredVersion: string | null;
    }
  | { readonly kind: 'rate_limit' }
  | {
      readonly kind: 'usage_limit';
      readonly resetAtMs?: number;
      readonly isOutOfCredit?: boolean;
    }
  | { readonly kind: 'unreachable' }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'context_full' }
  | { readonly kind: 'read_only_unheld'; readonly reason: ReadOnlyUnheldReason | null }
  | { readonly kind: 'other' };

export type ProviderFailure = Readonly<{
  providerId: ProviderId;
  cause: ProviderErrorClassification;
  reason: string | null;
  raw: string;
}>;
