import type { ResolvedValue } from '../resolvedArgs';
import type { ResolveResult } from '../resolveArgs';

export type ArgResult =
  | { readonly kind: 'value'; readonly value: ResolvedValue }
  | Exclude<ResolveResult, { readonly kind: 'resolved' }>;
