import type { DestinationId } from '../../shared/navigation/destinations';

export type CommandPage =
  'anywhere' | { readonly place: DestinationId } | { readonly lens: string };
